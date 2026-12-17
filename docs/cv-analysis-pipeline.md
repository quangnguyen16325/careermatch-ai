# CM-105 owned durable CV analysis pipeline

This connects owned private CV files to document extraction, the selected AI text adapter and persisted results. The default mock flow has been verified with real HTTP, PostgreSQL, PDF/DOCX bytes and the built AI service. A real Gemini key/model is still needed to verify live calls and quality; this document does not close CM-106/111 or claim semantic job ranking.

## Student API

Use ACTIVE STUDENT Bearer authentication and the existing upload API first.

- `POST /api/v1/students/me/cvs/:cvId/analyses`: returns **202** after committing the queue row/audit event. Mock accepts no body or `{}`. External Gemini requires `{ "consentToExternalProcessing": true }`; strings/numbers/null are not consent. Provider, model, owner IDs and unknown body fields are rejected. The server chooses provider/model from its configuration.
- `GET /api/v1/students/me/cvs/:cvId/analyses/:analysisId`: owned analysis, 200 even if its status is FAILED. Foreign/missing IDs and mismatched parent CV use the same 404; malformed UUIDs also use 404. Wrong roles use 403; missing/expired auth 401. Responses/errors are no-store.
- At most one QUEUED/PROCESSING analysis per CV. Competing starts use 409 `CV_ANALYSIS_IN_PROGRESS`; CV DELETE uses the same conflict while work is active. Terminal reruns create a new analysis ID; they do not mutate the old terminal record.

Response fields: `id`, `cvId`, `status`, `provider`, `model`, nullable `modelVersion`, `promptVersion`, `parserVersion`, `result`, `errorCode`, `createdAt`, `startedAt`, `completedAt`, plus `catalogSkills`. There is no public `summary`, owner ID, storage key, processing token, lease, full extracted text or database/session relation.

`result` is null while pending or failed. On COMPLETED it contains `skills` (name/confidence/evidence), education/experience/projects/certificates string arrays and nullable `careerGoal`. `catalogSkills` contains only confirmed catalog matches with skillId/name/confidence/evidence, for the frontend to map suggestions to the shared skill editor. Unknown names remain suggestions in result; no new catalog entries are silently created. Successful/failure completion has completedAt; failure has a safe errorCode and null result. Model/prompt versions describe the actual returned provider response, not an invented successful version before processing.

**Analysis never overwrites the Student profile or confirmed StudentSkill rows.** Show suggestions for review, then use the existing versioned profile/skill APIs after an explicit user decision. An analysis read is not an application-submission snapshot or Employer file-access grant.

## Student analysis progress and results

The Student CV workspace starts a request through the queue endpoint above and polls the returned owned analysis URL. `QUEUED` is presented as waiting for a worker, `PROCESSING` as active work, and `COMPLETED`/`FAILED` as terminal states. The response has no percentage, step counter or estimated completion time; the UI therefore uses an indeterminate activity indicator and never derives a numeric progress value from elapsed time. A refresh repeats the GET for the same CV and analysis IDs. A failed run can be explicitly retried as a new analysis after the existing request is terminal.

Completed `result.skills` are shown with the backend confidence and source evidence. `catalogSkills` identifies only catalog matches and supplies their `skillId`; the UI groups these separately from unlinked suggestions. This contract does not return a skill category or proficiency level, so the screen does not invent either. Empty results are shown as a completed analysis with no supported skills. A runtime response guard rejects unexpected statuses, malformed skill evidence or invalid confidence values and offers a status refresh. Authentication/authorization errors retain their Student-specific guidance. No analysis result mutates the saved profile.

Run the Student frontend unit and component contract tests with `pnpm --filter web test`; the analysis presentation and API boundary coverage lives in `apps/web/src/features/student/api/analysisApi.test.ts`.

## Durable lifecycle and fencing

The `20261124020000_durable_cv_analysis` additive migration adds requested/start/lease/processing-token/consent/version fields, a dispatch index and a partial unique active-analysis index. Queue state lives in PostgreSQL; no in-memory promise is the source of accepted work. New accepted rows have requestedAt and provider/model snapshots. Legacy imported active rows with requestedAt NULL are intentionally not dispatched/recovered automatically.

The worker polls every second, one active pipeline per API process. Start, claim, completion/failure and CV deletion take the same Cv row lock. Claims use SKIP LOCKED and an atomic QUEUED comparison. A processing token and 120-second lease fence completion writes. Duplicate API workers cannot both execute the same claimed row; the actual database unique index also protects against bypass writers.

A new worker instance can consume previously committed QUEUED work. Expired PROCESSING work becomes FAILED `AI_WORKER_INTERRUPTED` with one audit event; it is **not** automatically requeued because the original provider call may already have consumed quota. Late output cannot overwrite that terminal row or recreate a deleted CV. The user/operator reviews the failure and may request a new analysis explicitly. Graceful shutdown stops polling and waits for the current bounded pipeline; abrupt death is handled by lease expiry on the next enabled worker.

Completion, catalog-skill proposals, an audit event and one `CV_ANALYSIS_COMPLETED` notification commit together. The existing notification trigger/outbox handles realtime delivery after commit. Failed jobs do not emit success notifications. CV deletion may leave an owned historical notification containing resource IDs; the deleted analysis/CV itself is no longer retrievable. This is not a complete account-erasure/retention implementation.

## Parsing and provider safety

The API privately reads the CV through its UUID-only no-follow filesystem adapter and sends bytes/MIME to the internal allowlisted AI origin (`ai`, localhost or loopback), never a user-supplied URL. Internal `POST /v1/documents/extract` accepts raw PDF/DOCX up to 10 MiB. It does not call Google. Requests are bounded to two concurrent parsers and a 20-second total deadline; excess returns busy. Subprocess parsing has 512 MiB address-space and 15-second CPU limits, no inherited key/secret env, no stderr/body logging, and bounded text/output. This is resource isolation, **not a full OS sandbox**.

Parser baseline is adapted from Noooark's PR #158 with credit in source/commit; the original career-section helper remains available. pypdf/python-docx are pinned. PDF encryption, >20 pages, empty/scanned unreadable text and >100,000 extracted characters fail explicitly; no silent page truncation. DOCX ZIP entries/types/paths/expansion/XML are checked before loading; ≤256 entries, ≤20 MiB expanded, ≤1 MiB per XML part, no macro/encrypted/traversal/DTD/entity entries. Paragraph/table bounds fail rather than truncate. No OCR is implemented. Supported containers can still be unreadable by the parser.

The API rechecks account status/Student role and job eligibility before the AI text call. Gemini requires recorded per-job consent and the provider-wide `LLM_ALLOW_EXTERNAL` opt-in. The request includes expected provider/model and per-request consent; FastAPI checks them before export. If an operator switches the service/model while an old mock job waits, it fails configuration validation instead of exporting an unconsented CV or accepting mislabeled output. Mock skill evidence is now taken verbatim from source.

The core API bounds AI response bytes, deadlines (25 seconds parser / 50 seconds analysis), status/error codes, metadata, collection sizes, confidence and evidence substrings. Redirects are rejected. Only allowlisted safe failures are persisted. Gemini's own deadline/retries remain documented in [provider integration](ai-provider-integration.md). Errors include unreadable/oversize/parse timeout, quota/busy/configuration, storage failure and interrupted worker; there is no mock-success fallback after real failure. No key was used during local pipeline verification.

## Configuration

Compose forwards `CV_ANALYSIS_PROVIDER` from `LLM_PROVIDER`, `CV_ANALYSIS_MODEL` from `LLM_MODEL`, and `CV_ANALYSIS_WORKER_ENABLED` (default true). Mock always snapshots `mock-keyword`; real Gemini requires a configured safe model ID. AI_SERVICE_URL must be an internal local-demo origin with no credentials/path/query/fragment; no public arbitrary parser service is allowed by this boundary.

To activate real AI, follow [Gemini setup](ai-provider-integration.md), then recreate **both API and AI** so their snapshots/configuration agree:

```bash
scripts/demo/compose.sh up -d --build --wait api ai
```

If an existing proxy caches old container addresses, restart `web edge`, then run the domain smoke. A queued job accepted under another provider/model fails rather than being silently migrated. Do not rewrite provider/consent fields of old jobs to make them run. Keep mock for deterministic CI; CI disables automatic dispatch and explicitly controls worker instances for repeatable races, then tests lifecycle startup/recovery in the database regression. Normal demo starts enable polling.

## Migration and operational caveats

Before migration, review duplicate active rows and legacy queued/processing rows. The unique-index migration fails on active duplicates; it does not silently drop jobs or rewrite historical completion dates. Stop/reconcile any external legacy writers with the team before applying a cleanup. Do not drop the index or reset a shared database to force deployment. Legacy active rows with no requestedAt can block a new request and require reviewed operator resolution; they are not eligible for automatic paid calls.

A worker-disabled deployment accepts durable jobs but cannot complete them until an enabled worker runs. Monitor pending/processing age and failures; do not use health as proof that a provider key or dispatcher is available. No distributed quota scheduler, automatic billed retry, OCR, malware sandbox, semantic matching or production SLA is provided. Keep paired DB/CV backups and test migration/restore on the isolated local stack as described in the existing operations runbook.

## Demo and evidence

1. Login the seeded Student in same-origin Swagger and authorize Bearer requests.
2. Upload `apps/api/test/fixtures/analysis-readable.pdf` or `.docx` (synthetic only), retain cvId.
3. POST its analyses endpoint. For Gemini explicitly opt in. Retain analysisId; poll that GET every ~3 seconds, stop on COMPLETED/FAILED and on page unmount; back off on network errors.
4. Show provider/model/versions and result suggestions, unchanged confirmed profile, catalog mappings and completion inbox notification. A 202 is acceptance, not success. A mock completion is clearly labeled mock, not real AI quality.
5. Test a duplicate start while pending (409), wrong-owner GET (404), malformed document (FAILED) and a completed rerun with a new ID. Do not demonstrate with a real CV until external consent/data-use policy is approved.

Local checks after rebasing current develop: 444 API unit tests, 159 HTTP tests and 64 AI tests passed. The real PostgreSQL/file regression passed full PDF/DOCX extraction + mock analysis, durable restart, conflict/index, two-worker race, foreign access/parent mismatch, metadata/catalog proposal persistence, unchanged profile/skills, consent/quota, suspension and stale completion after delete. Provider faults/races use controlled clients; live Google quality remains pending credentials/evaluation.

Run only on an isolated stack with `CV_ANALYSIS_WORKER_ENABLED=false` for deterministic setup:

```bash
docker compose exec -T -e CV_ANALYSIS_TEST_DISPOSABLE=1 api node test/cv-analysis.database.mjs
```

The script starts its own controlled worker instances, creates/removes synthetic accounts/CVs/skills/notifications, and never resets shared data. Docker CI runs it. Parser tests execute actual subprocess parsing; transport tests use mocked persistence and do not substitute for database evidence. Bugbot reviewed the locking/consent/fencing/parser boundaries and found no verified merge-blocking bugs.

### Mock analysis response

The mock provider recognizes English and Vietnamese CV headings and returns source
excerpts in education, experience, projects, certificates and career_goal. A
skills heading ends the preceding section. Each list contains up to 20 excerpts
of up to 1,000 characters each. The same text limit applies to the career goal.
Missing sections yield empty lists or a null goal. Skill evidence retains the
matched source spelling, including repeated spaces and embedded zero-width spaces.

Successful CV analysis, embedding and matching requests echo the validated
X-Correlation-ID header in the response header and correlation_id field. If the
header is absent, the service uses the body ID or generates a UUID v4.


### Document reading order and limits

The private parser reads text-based PDF pages in sequence, with a blank line
between nonempty pages. A PDF with no extractable text returns
`CV_TEXT_UNREADABLE`. Export a searchable PDF or upload a DOCX with selectable text.
DOCX paragraphs and top-level table rows follow their order in the document.
Cells in each row are joined with ` | `. Both formats accept up to 100,000
output characters including separators.
