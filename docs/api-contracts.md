# API integration contract — working proposal v0.1

Prepared for CM-036. Review date: 2026-11-17.

This document records the frontend/backend integration contracts and distinguishes
implemented modules from proposals. Authentication/session/recovery,
[Student and Career Profile](student-profile-api.md), and authenticated Student
recommendation routes are implemented.
[Recruitment](recruitment-api.md) and [notification](notifications.md) delivery
have their own current contract documents. [Owned CV analysis](cv-analysis-pipeline.md)
is implemented. Verify exact response shapes against Swagger and focused tests.
Verify implemented routes in Swagger; a contract or wireframe alone does not
prove feature completion or final scope approval.

## Service boundaries and ownership

- React calls NestJS at `http://localhost:3000/api/v1`. Its environment variable is
  `VITE_API_URL`. React owns presentation and transient UI state, not authorization.
- NestJS validates input, authorizes roles and ownership, manages sessions, and
  persists business records through Prisma/PostgreSQL. Never accept a client-supplied
  `userId`, `studentId`, account status, or verification flag for self-service writes.
- FastAPI is an internal analysis boundary at `AI_SERVICE_URL`, normally
  `http://localhost:8001`. React must not upload private CVs directly to this service.
  NestJS supplies minimal extracted text/skills and validates returned data before saving it.
- PostgreSQL is the source of truth. Redis may support queues/cache, but cached
  values cannot replace permission checks. CV bytes live in private storage;
  `Cv.storageKey` stays internal. Notifications follow persisted state changes.
- Match scores are advisory. Neither service accepts/rejects applicants automatically.

Existing NestJS `GET /api/v1` and `GET /api/v1/health` are public. `/docs` is the
current generated Swagger UI; it describes implemented routes only. Existing
`ValidationPipe` rejects unknown DTO fields. Session management and bounded local
auth rate limits are implemented. [Authorization helpers](authorization.md) are
available for feature modules; each new route must apply its own role and ownership
policy. The auth filter implements the error envelope for auth routes; feature
routes must explicitly adopt it. Other proposed behavior below remains future work.

## Shared wire conventions

- JSON uses camelCase; the FastAPI boundary retains its existing snake_case keys.
- IDs are UUID strings; timestamps are ISO 8601 UTC strings such as
  `2026-11-17T03:00:00.000Z`. Enums retain the uppercase values in the Prisma schema.
- Single-resource success responses return the resource directly, without a `data`
  wrapper. `204` responses have no body. Error responses use the proposed envelope below.
- Paginated lists accept `page` (integer, default 1, minimum 1) and `pageSize`
  (integer, default 20, range 1–100). Invalid values return `400`. Lists return
  `{ "items": [], "page": 1, "pageSize": 20, "total": 0 }`. CVs sort by
  `createdAt DESC, id DESC` for deterministic ordering.
- PATCH distinguishes omission (unchanged) from explicit `null` (clear a nullable
  field). Reject empty PATCH objects and unknown fields. Trim names and profile
  text; trim and lowercase email addresses. Do not trim or silently truncate passwords.
- Authenticated resource responses use `Cache-Control: no-store`. Never return
  password hashes, token digests, verification/reset tokens, or storage keys.

## Student job recommendations — CM-060

### GET /api/v1/students/me/recommendations — authenticated STUDENT

Accepts `page` (default 1) and `pageSize` (default 20, range 1–100). The server
derives the Student from the authenticated session. It compares confirmed profile
skills with jobs whose status is `PUBLISHED`; drafts, pending approvals, rejected,
and closed jobs are excluded. Results are unique by job ID, ranked by score
descending, then publication time descending and ID ascending. Pagination is
applied after ranking so `rank` remains the position in the full list.

The response contains `data`, `meta` (`page`, `pageSize`, `total`, `totalPages`),
and `profileStatus` (`PROFILE_MISSING`, `SKILLS_MISSING`, or `READY`). Each result
includes the public job summary, 1-based `rank`, and `match`:

```json
{
  "data": [{
    "id": "job-uuid",
    "title": "Backend Engineer",
    "description": "Build services.",
    "location": "Hanoi",
    "workMode": "HYBRID",
    "publishedAt": "2026-11-17T03:00:00.000Z",
    "company": { "name": "Example Co", "location": "Hanoi" },
    "category": { "id": "category-uuid", "name": "Engineering" },
    "skills": [{
      "skill": { "id": "skill-uuid", "name": "Python" },
      "required": true
    }],
    "rank": 1,
    "match": {
      "calculationStatus": "COMPLETED",
      "requirementsSource": "STRUCTURED",
      "errorCode": null,
      "score": 90,
      "skillScore": 90,
      "semanticScore": null,
      "matchedSkills": ["Python"],
      "missingSkills": ["Docker"],
      "explanation": "Matched 1 of 2 required skills.",
      "engineVersion": "rule-based-v1",
      "advisoryOnly": true
    }
  }],
  "meta": { "page": 1, "pageSize": 20, "total": 1, "totalPages": 1 },
  "profileStatus": "READY"
}
```

Scores are an advisory skill comparison, not a hiring decision, candidate
ranking for employers, or employment guarantee. The existing deterministic
formula gives required-skill coverage up to 90 points and preferred-skill matches
up to 10 points. Structured employer skill tags are preferred. If none are
provided, known skills can be inferred from the job description; such scores use
`requirementsSource: "DESCRIPTION_INFERRED"` and are explicitly estimates. If no
requirements can be identified, `calculationStatus` is `UNAVAILABLE`,
`requirementsSource` is `"NONE"`, and `score`/`skillScore` are `null` rather than
zero. An optional semantic score is only used for structured requirements when
requested and the required text is present. Application-scoped employer matches
always use the rule-based calculation with semantic scoring disabled, use the
CV analysis tied to the application's submitted CV, and persist the extraction
provider/model as provenance. No score automatically filters, rejects, or hires
a candidate. A missing profile or empty profile-skill list returns an empty page
with the corresponding `profileStatus`; a ready profile with no published jobs
returns an empty `READY` page. Recommendation match data is recalculated per
request rather than persisted. Invalid AI responses or unavailable AI service
return `503` without a partial/success-shaped recommendation list.

### Employer application match

`GET /applications/:id` includes the application-scoped match, if one exists.
`POST /applications/:id/match/recalculate` is restricted to an employer who owns
the application or an administrator. The result includes `applicationId`,
`jobId`, `cvId`, and `cvAnalysisId`, along with the match status, nullable score,
matched/missing skills, supporting evidence, extraction provider/model, engine
version, error code, and calculation timestamps. It always uses the CV attached
to that application; it does not read the student's latest profile CV.

Match statuses distinguish `PENDING` CV analysis, `PROCESSING`, `COMPLETED`,
`SOURCE_UNAVAILABLE`, `INSUFFICIENT_EVIDENCE`, `UNAVAILABLE` job requirements,
`FAILED`, and `STALE`. A missing score is never represented as zero. The
API verifies that the attached CV file is still available and matches its
stored size before matching. The FastAPI match endpoint receives persisted
extracted skills and job text; it does not access CV storage directly.
Rechecking a pending CV analysis is throttled for 15 seconds. CV/project
excerpts remain context-only and are returned only when linked to matched CV
skills.

Proposed error format:

```json
{
  "statusCode": 400,
  "code": "VALIDATION_ERROR",
  "message": "Request validation failed.",
  "details": [{ "field": "email", "code": "INVALID_EMAIL" }],
  "requestId": "req-example"
}
```

Clients branch on `code`, not English message text. `details` is an array (empty
when not applicable); field errors must never echo passwords or token values.
The error handler generates/validates a bounded request ID and returns it through
`X-Request-Id`. Propagate that ID to the AI call without logging private text.

Expected errors: `400 VALIDATION_ERROR`; `401 AUTHENTICATION_REQUIRED`,
`INVALID_CREDENTIALS`, or `INVALID_REFRESH_TOKEN`; `403 FORBIDDEN`,
`EMAIL_NOT_VERIFIED`, or `ACCOUNT_SUSPENDED`; `404 RESOURCE_NOT_FOUND`;
`409 EMAIL_ALREADY_EXISTS`, `PROFILE_ALREADY_EXISTS`, or `CV_ANALYSIS_IN_PROGRESS`;
`413 FILE_TOO_LARGE`; `415 UNSUPPORTED_CV_TYPE`; `429 RATE_LIMITED`;
`502 AI_INVALID_RESPONSE`; `503 AI_UNAVAILABLE`; `504 AI_TIMEOUT`.
Unexpected failures use `500 INTERNAL_ERROR` without stack traces. Rate-limited
responses provide `Retry-After`. These envelopes are not yet implemented.

## Student rejection improvement drafts — CM-065

The following routes are restricted to the authenticated student who owns a
`REJECTED` or `DECLINED` application. Draft generation requires a completed
rejection analysis whose CV-analysis record references the CV attached to that
application; it never substitutes the student's latest CV.

- `GET /applications/:id/rejection-improvements` returns task records and their
  versions, newest version first.
- `POST /applications/:id/rejection-improvements/:type/generate` creates a new
  version. `type` is `CV`, `STAR`, or `COVER_LETTER`. Generation uses the
  submitted-CV extraction, documented student profile/project details, job
  description, structured job skills, and employer rejection feedback. External
  providers are called only when the consent recorded for the rejection analysis
  permits external processing.
- `PATCH /applications/:id/rejection-improvements/:type/versions/:version`
  accepts `{ "content": { ... } }` for the current unapproved version. Source
  project IDs and featured skills must remain linked to generated evidence.
- `POST /applications/:id/rejection-improvements/:type/versions/:version/approve`
  records the student's explicit approval. Drafts and approval are saved
  separately; the API never overwrites the submitted CV, student profile, or
  application.
- `POST /applications/:id/rejection-improvements/:type/versions/:version/complete`
  marks an approved current version complete. Approval and completion are
  separate actions.

Task statuses are `NOT_STARTED`, `GENERATING`, `PREVIEW_READY`, `APPROVED`,
`COMPLETED`, and `FAILED`. Version statuses are `PREVIEW_READY`, `APPROVED`,
and `COMPLETED`. Regeneration creates a new version while retaining previous
versions for review. Failed generation can be retried without deleting the
existing version history. Invalid ownership/status, missing analysis, stale
versions, invalid source links, and active-generation conflicts return explicit
error codes; provider errors do not create success-shaped previews.

## Authentication — CM-040 through CM-043

### POST /auth/register — public, implemented (CM-040)

```json
{
  "email": "student@example.com",
  "password": "example-password-change-me",
  "role": "STUDENT",
  "fullName": "Example Student"
}
```

`email` must be valid and at most 254 characters. Passwords are 12–128 characters;
`fullName` is 1–120 characters after trimming. Only `STUDENT` and `EMPLOYER` may
self-register; reject `ADMIN`. Create User and the appropriate profile atomically.
Reject a normalized-email uniqueness conflict with `409 EMAIL_ALREADY_EXISTS`.
Never expose a partial user/profile pair if a transaction fails.

Return `201` with the public User shape below and no session tokens. For this
working proposal, registration keeps the schema's `PENDING_VERIFICATION` default.
Call resend-verification after registration and follow the CM-043 email flow;
frontend verification/reset pages and public SMTP delivery remain separate work.
Seeded local test accounts may be ACTIVE and must remain clearly test-only.

### POST /auth/login — public, implemented (CM-041)

Request: `{ "email": "student@example.com", "password": "example-password-change-me" }`.
Return `200` for an ACTIVE account:

```json
{
  "user": {
    "id": "00000000-0000-4000-8000-000000000001",
    "email": "student@example.com",
    "role": "STUDENT",
    "status": "ACTIVE",
    "emailVerified": "2026-11-17T03:00:00.000Z"
  },
  "accessToken": "<access-token>",
  "tokenType": "Bearer",
  "expiresIn": 900
}
```

The public User shape is `id`, `email`, `role`, `status`, and nullable
`emailVerified`; registration uses the same shape. Invalid email/password pairs
return the same `401 INVALID_CREDENTIALS`. Check credentials before returning
`EMAIL_NOT_VERIFIED` or `ACCOUNT_SUSPENDED`. Token TTLs come from
`JWT_ACCESS_TTL`/`JWT_REFRESH_TTL`; `expiresIn` is computed seconds, not hardcoded.

### Session transport and lifecycle — implemented (CM-041)

Access tokens travel as `Authorization: Bearer <token>` and stay in frontend
memory. Refresh tokens are returned only in an HttpOnly cookie named
`careermatch_refresh`, never in JSON or localStorage. Cookie settings: host-only,
`Path=/api/v1/auth`, `SameSite=Lax`, and `Secure` in production. Local HTTP
development may omit Secure. Cookie lifetime matches the refresh TTL.

Frontend uses `credentials: "include"` on login, refresh, and logout. Production
deployment must keep frontend/API same-site over HTTPS for this cookie policy.
Cross-site hosting needs a separately reviewed cookie/CSRF design. NestJS must
validate Origin against configured `WEB_ORIGIN` for login, refresh, and logout;
browser cookie requests with a missing/disallowed Origin are rejected. Test/nonbrowser
clients must send the configured Origin too. CORS alone does not prevent CSRF.

- `POST /auth/refresh`: no JSON body, refresh cookie plus allowed Origin. Rotate
  refresh tokens atomically; return `200` with `accessToken`, `tokenType`, and
  `expiresIn`, and replace the cookie. Invalid/expired/reused tokens return
  `401 INVALID_REFRESH_TOKEN` and clear the cookie. Reuse revokes the session family.
- `POST /auth/logout`: no JSON body, refresh cookie plus allowed Origin. Revoke
  that session family and clear the cookie with the same attributes; return
  idempotent `204` even when the cookie is already absent/expired.
- `GET /auth/me`: Bearer token required, return `200` public User. Protected
  endpoints check current account and session state so logout/suspension revokes
  access immediately, rather than waiting for the access-token expiry.

Access JWTs include `sub`, `sid`, role, `iat`, `exp`, issuer, and audience. Verify
signature, expiry, issuer/audience, live session, and current account status on
every protected request. Session persistence, rotation/reuse tracking, JWT issuer/
audience configuration, password hashing, cookie parsing, Origin checks and local
rate limits are implemented in CM-040/041. Future feature routes still need the
reusable role/ownership guards delivered in CM-042; distributed rate limits remain pending.

### Verification and recovery — CM-043, implemented

- `POST /auth/verify-email`: `{ "token": "<single-use-token>" }`; valid token
  returns `204` and atomically activates the account. Invalid/expired/used token
  returns `400 INVALID_VERIFICATION_TOKEN`. No access/refresh token is issued.
- `POST /auth/resend-verification`: `{ "email": "student@example.com" }`;
  return `202` with `{ "message": "If eligible, verification instructions will be sent." }` for valid email input, regardless of account eligibility. Capacity/rate limits may return 429.
- `POST /auth/forgot-password`: same email shape; always return `202` with
  `{ "message": "If eligible, password reset instructions will be sent." }`.
- `POST /auth/reset-password`: `{ "token": "<single-use-token>", "newPassword": "another-example-password" }`;
  valid request returns `204`, changes the password, consumes the token, and
  revokes all sessions. Invalid/expired/used token returns `400 INVALID_RESET_TOKEN`.

Tokens are hashed, expiring and single use. Default TTLs are 24h for verification
and 30m for reset. SMTP transport captures local messages in Mailpit; no external
mailbox delivery is claimed. Email jobs are bounded, in-process work, and 202 is
not delivery confirmation. See [the delivery guide](account-recovery.md) for
cooldowns, retry behavior, limits, configuration and frontend fragment links.

## Student and Career Profile — CM-044, implemented

All self-service routes require an ACTIVE STUDENT and resolve ownership from the
session. See the [complete implemented contract](student-profile-api.md) for
field limits, structured education/experience/projects, concurrency and examples.

- `GET /students/me/profile`: current owned Profile; 404 if missing.
- `POST /students/me/profile`: create a missing profile with fullName; 409 if one
  already exists. Normal registration already creates an initial profile.
- `PATCH /students/me/profile`: update supplied supported fields; required
  `expectedVersion` from the latest GET. Omitted sections remain unchanged;
  empty arrays clear the corresponding section. Successful saves increment version.
- `PUT /students/me/skills`: `{ "expectedVersion": 1, "skills": [{ "skillId": "<uuid>", "level": null }] }`;
  replace the full confirmed selection atomically. Reject duplicates, unknown IDs,
  more than 100 selections or invalid levels (null or integer 1–5). Source is
  server-set MANUAL; an empty array clears skills.
- Catalog lookup is `GET /skills?search=type&limit=20`, using the existing public
  catalog implementation. The old `q/page/pageSize` proposal is superseded.

Profile responses expose safe profile fields, bounded structured career sections,
flattened catalog skills, version and timestamps. They omit userId, account/session
relations and CV/storage details. Both profile and skills share the same version;
concurrent edits return `409 PROFILE_VERSION_CONFLICT` without partial writes.
Structured sections are stored as validated JSONB by the additive CM-044 migration.
Certificates remain outside the editable profile contract. These API endpoints
are implemented; Student UI integration and CM-045 file storage remain separate.

## CV storage and owned analysis pipeline — CM-045/105 implemented

CV upload/list/download/delete are implemented in [cv-storage-api.md](cv-storage-api.md). Owned analysis queue/polling and persistence are implemented in [cv-analysis-pipeline.md](cv-analysis-pipeline.md); real-provider quality evaluation remains separate.

Require ACTIVE STUDENT ownership for every CV operation. Foreign and unknown CV
IDs both return `404 RESOURCE_NOT_FOUND`. This contract does not grant Employers
unrestricted CV access; applicant-specific access must be designed in recruitment APIs.

- `POST /students/me/cvs`: multipart/form-data with exactly one `file`, PDF or
  DOCX, maximum 10 MiB. Validate extension, detected content, and parser-compatible
  MIME type, not just the submitted Content-Type. Reject missing/multiple files
  with `400`, oversized files with `413`, unsupported/mismatched content with `415`.
  Return `201` CV metadata. Upload does not automatically invoke analysis.
- `GET /students/me/cvs?page=1&pageSize=20`: return paginated CV metadata items.
- `GET /students/me/cvs/:cvId/download`: return `200` private file bytes with the
  validated Content-Type and safe `Content-Disposition: attachment`. Do not return
  public storage URLs. Fetch with Bearer auth and create a temporary browser blob URL.
- `DELETE /students/me/cvs/:cvId`: delete the owned file and metadata/derived
  analysis under a documented recovery-safe storage strategy; return `204`.
  Return `409 CV_ANALYSIS_IN_PROGRESS` during an active analysis. Unknown/already
  deleted IDs return `404`, not success.

CV metadata is `{ "id": "<uuid>", "originalName": "sample-cv.pdf",
"mimeType": "application/pdf", "sizeBytes": 1024,
"createdAt": "2026-11-17T03:00:00.000Z" }`. DOCX MIME type is
`application/vnd.openxmlformats-officedocument.wordprocessingml.document`.
Do not serialize raw Prisma Cv objects, student IDs, or storage keys.

- `POST /students/me/cvs/:cvId/analyses`: no body required for mock; Gemini requires `{ "consentToExternalProcessing": true }`. Create a queued job and
  return `202` Analysis shape below with `status: QUEUED`. At most one QUEUED or
  PROCESSING job may exist per CV; competing starts return `409 CV_ANALYSIS_IN_PROGRESS`.
  A finished/failed CV may be analyzed again as a new analysis record.
- `GET /students/me/cvs/:cvId/analyses/:analysisId`: return `200` Analysis, checking
  both CV ownership and that the analysis belongs to the specified CV.
- State transitions: `QUEUED → PROCESSING → COMPLETED | FAILED`. Terminal records
  are immutable; explicit reruns create new records. Clients poll every 3 seconds
  while pending, stop at terminal state or unmount, and back off on failures.

```json
{
  "id": "00000000-0000-4000-8000-000000000003",
  "cvId": "00000000-0000-4000-8000-000000000004",
  "status": "QUEUED",
  "provider": "mock",
  "model": "mock-keyword",
  "modelVersion": null,
  "result": null,
  "errorCode": null,
  "createdAt": "2026-11-17T03:00:00.000Z",
  "completedAt": null
}
```

`modelVersion` may be null until the worker receives output. COMPLETED has a
non-null result and completedAt, with null errorCode. FAILED has null result, a
safe errorCode, and completedAt. QUEUED/PROCESSING have null result/errorCode/
completedAt. Completed result contains `skills` (`name`, confidence 0–1, nullable
evidence), `education`, `projects`, `experience`, `certificates` (string arrays),
and nullable `careerGoal`. NestJS maps `career_goal` to `careerGoal`.

AI failures after queue acceptance are persisted as FAILED with `CV_TEXT_UNREADABLE`,
`AI_TIMEOUT`, `AI_UNAVAILABLE`, or `AI_INVALID_RESPONSE`; the polling GET still returns
`200` for the resource. Queue unavailability before acceptance returns `503` and
must not leave a job that the response claims was accepted. Provider retries are bounded by the adapter; interrupted worker jobs fail without automatic provider replay. Completion/notification writes are fenced and atomic.

## Existing FastAPI boundary and pending integration

The following routes exist in `services/ai/app/main.py`. Full schema constraints
are in `services/ai/app/schemas.py`; these are currently local mock/rule-based
behavior, not evidence of a production LLM or embedding integration.

- `POST /v1/cv/analyze`: `{ "text": "Built REST APIs with TypeScript and PostgreSQL." }`.
  Text length is 1–100000. Response has `skills` with name/confidence/evidence,
  `education`, `projects`, `experience`, `certificates`, `career_goal`, `provider`,
  and `model_version`. The mock extracts known keywords; section arrays are empty.
- `POST /v1/matches/calculate`: `{ "student_skills": ["TypeScript"],
"required_skills": ["TypeScript", "Docker"], "preferred_skills": [] }`.
  Response has score 0–100, `matched_skills`, `missing_skills`, `explanation`,
  `engine_version`, and `advisory_only: true`. The starter is rule-based, not semantic
  matching. No required skills currently produces score zero.
- Invalid request schemas currently use FastAPI's native `422` response. The
  NestJS worker maps service/network/schema failures to safe public error codes;
  it must not forward provider exceptions or FastAPI internals to React.

CM-098/105/106 must add request correlation, explicit model identity, provider
timeouts, bounded retry/rate-limit behavior, and stable versioned schemas. Existing
analysis output has no separate `model` identifier; agree a server-owned mapping
before populating required `CvAnalysis.model`. Raw CV IDs/storage paths are not part
of the current FastAPI request. Service-to-service authentication/network isolation
must be implemented before exposing the worker in a shared/cloud environment.
Do not enable external LLM traffic until provider and data-handling settings are reviewed.

## Implementation handoff and acceptance

This proposal makes routine integration choices explicit. Verification/recovery
are now implemented as documented in CM-043; structured profile collections remain proposed. Changes
to these shapes must be discussed in the linked Issue/PR before updating both
frontend mocks and backend DTOs; implemented DTOs and Swagger must match this document.

- `quangnguyen16325`: API conventions, identity/session persistence, Student and
  CV contracts, authentication and ownership tests.
- `tanthinh24`: Student/auth screens and mock fixtures for success, validation,
  unauthorized, expired-session, empty-list, and analysis-failure states.
- `letho2k5` and `NguyenDucHoangHuy`: reuse the conventions for Employer/Admin UI
  and recruitment APIs; confirm applicant-specific CV access separately.
- `Noooark`: agree AI schemas/version mapping with CM-098 and failure handling
  with CM-106; retain deterministic fixtures.

Before calling an endpoint delivered, verify valid and invalid requests, unknown
fields, anonymous/wrong-role/cross-user access, normalized-email races, refresh
rotation/reuse/logout, file validation, and analysis terminal states as applicable.
Capture real test and CI results. Planned dates are not delivery dates.

CM-036 delivers this written integration proposal. CM-037 resolves database gaps;
CM-038/039 verify environment/CI; CM-040/041/042 implement the initial auth slice.
CM-043 delivers the backend verification/recovery flow with local SMTP evidence;
frontend pages and public mail delivery remain separate work.
Do not wait for the entire backend to finish: build frontend mocks and AI fixtures
against the agreed contract while implementation progresses in parallel.

## Real-provider text boundary — CM-106

[Gemini adapter and failure contract](ai-provider-integration.md) adds explicit opt-in real text extraction to `POST /v1/cv/analyze`, with bounded deadlines/retries, strict evidence validation and additive prompt-version metadata. Mock remains the CI default; arbitrary provider labels can no longer masquerade as mock success. Validation errors are now safe 422 envelopes without raw input. This is not the queued/owned Nest CV-analysis pipeline, live quality evidence or semantic ranking; those remain separate.

### Recommendation request limits

The current local-demo recommendation endpoint ranks the complete published catalog
only up to 100 jobs. It queries at most 101 rows and returns HTTP 503 with
`RECOMMENDATIONS_CAPACITY_EXCEEDED` above that limit, rather than pretending a
truncated subset is a global ranking. Scoring has a shared 10-second deadline,
up to four concurrent internal AI requests, and cancellation on failure; it never
enables semantic/external processing. Out-of-range pages return empty results
without scoring. Larger catalogs need a separate bounded batch/cache or retrieval
implementation before this limit can be raised.

## AI Job Comparison — implemented

All self-service job comparison routes require an ACTIVE STUDENT session (`AuthGuard`, `RolesGuard`, `@Roles('STUDENT')`) and return `Cache-Control: no-store`. Comparison is stateless on-demand with no additional database table.

- `POST /api/v1/students/me/jobs/compare`: `{ "jobIds": ["<uuid>", "<uuid>"] }` (2 to 3 unique published job UUIDs).
  - Returns `200` with `{ "jobs": ComparedJobItem[], "profileStatus": "PROFILE_MISSING" | "SKILLS_MISSING" | "READY", "hasCareerGoal": boolean }`.
  - Preserves requested `jobIds` order and includes structured job attributes (`salary`, `workMode`, `employmentType`, `experienceLevel`, `location`, `requirements`, `benefits`, `company`, `skills`, `isSaved`) alongside deterministic/hybrid `match` breakdown (`score`, `skillScore`, `semanticScore`, `matchedSkills`, `missingSkills`).
  - Returns `404 JOB_NOT_FOUND` if any requested job does not exist or is not `PUBLISHED`.
  - When `profileStatus !== "READY"`, job attributes are still returned with `match: null` so students can compare job facts immediately.
- `POST /api/v1/students/me/jobs/compare/ai-advice`: `{ "jobIds": ["<uuid>", "<uuid>"], "locale": "vi" | "en", "consentToExternalProcessing": true }`.
  - Requires `consentToExternalProcessing: true` whenever `CV_ANALYSIS_PROVIDER !== "mock"` (returns `400 AI_CONSENT_REQUIRED` otherwise).
  - Calls internal FastAPI `POST /v1/advisor/compare-jobs` with contact-minimized student & job payloads and returns `200` advisory-only output: `{ "summary", "recommendedOrder": [{ "jobId", "rank", "reason" }], "jobAnalyses": [{ "jobId", "pros", "cons", "careerGoalAlignment" }], "decisionTip", "provider", "model", "advisoryOnly": true }`.
  - Internal FastAPI `POST /v1/advisor/compare-jobs` supports `mock` (deterministic EN/VI), `groq` (including strict JSON schema for `openai/gpt-oss-20b`/`120b`), and `gemini`, and rejects unknown or duplicated `job_id` outputs with `502 AI_INVALID_RESPONSE`.

## Native Mobile Authentication — implemented

To support React Native (Expo) clients storing refresh tokens in OS Keychain/Keystore (`expo-secure-store`) without loosening browser cookie/Origin CSRF enforcement on Web `/auth/*`, three dedicated mobile session routes reuse `SessionService` and return `Cache-Control: no-store` without `Set-Cookie`:

- `POST /api/v1/auth/mobile/login`: `{ "email", "password" }` -> returns `200` with `{ "user", "accessToken", "refreshToken", "refreshExpiresAt", "tokenType", "expiresIn" }`.
- `POST /api/v1/auth/mobile/refresh`: `{ "refreshToken": "<43-char-opaque-token>" }` -> rotates the refresh token atomically and returns `200` with `{ "accessToken", "refreshToken", "refreshExpiresAt", "tokenType", "expiresIn" }`. Invalid/reused tokens return `401 INVALID_REFRESH_TOKEN`.
- `POST /api/v1/auth/mobile/logout`: `{ "refreshToken"?: "<43-char-opaque-token>" }` -> idempotently revokes the session family and returns `204`.

## Student Startup Hub — implemented

All Startup Hub routes require an ACTIVE STUDENT session (`AuthGuard`, `RolesGuard`, `@Roles('STUDENT')`) and return `Cache-Control: no-store`.

- `GET /api/v1/startups/projects`: explore active student startup projects (`search`, `stage`, `domain`, pagination) with automatic viewer skill-fit scoring.
- `GET /api/v1/startups/projects/my`: list projects founded by the authenticated student with incoming applications, CV attachment flag, and Teammate Fit Scores (candidate email is hidden until `ACCEPTED`).
- `POST /api/v1/startups/projects` & `PATCH /api/v1/startups/projects/:projectId`: create (max 3 active projects per student) or update startup project lifecycle (`RECRUITING` -> `IN_PROGRESS` -> `CLOSED`).
- `GET/PUT /api/v1/startups/availability/me` & `GET /api/v1/startups/teammates`: two-way teammate discovery pool (hides CV files and personal emails).
- `POST /api/v1/startups/projects/:projectId/requests` & `POST /api/v1/startups/projects/:projectId/invitations`: submit join request (with optional owned `cvId`) or invite an available teammate; automatically computes `Teammate Fit Score` and emits real-time `NotificationOutbox` events.
- `GET /api/v1/startups/requests/me` & `POST /api/v1/startups/requests/:requestId/decision`: manage requests/invitations (`ACCEPTED`, `REJECTED`, `WITHDRAWN`); unlocks contact channel/email only after `ACCEPTED`.
- `GET /api/v1/startups/requests/:requestId/cv/download`: authorized project founder downloads CV attached to an application (`404` for unauthorized callers).
- `POST /api/v1/startups/requests/:requestId/ai-fit`: calls internal FastAPI `POST /v1/advisor/startup-fit` (consent required for Groq/Gemini) to generate advisory `summary`, `teamValueAdd`, `risksAndGaps`, and `interviewQuestions`.
