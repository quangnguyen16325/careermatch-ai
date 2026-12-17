# CM-106 Gemini provider boundary

This implements a configurable real-provider **text extraction boundary** and bounded failures. It does not yet establish successful live account access, semantic ranking or measured real-AI quality. [CM-105](cv-analysis-pipeline.md) subsequently adds owned PDF/DOCX parsing, durable analysis jobs and result persistence; it does not overwrite confirmed profile fields. Current demo/CI defaults remain mock. A real API key/model and explicit external-data opt-in are required before a live call.

## Groq CV extraction for the local demo

Set `LLM_PROVIDER=groq`, `LLM_MODEL=openai/gpt-oss-20b`, `LLM_ALLOW_EXTERNAL=true` and the Groq-issued `LLM_API_KEY` in the private `.env.demo`. Rebuild with `scripts/demo/compose.sh up -d --build --wait`. The API and worker must use the same provider and model as FastAPI. In the Student CV workspace, select external processing for the document before starting analysis. Check the Groq account for its enabled models and quota. The standalone quality evaluation script below currently targets Gemini.

## Configure Gemini for the isolated local demo

Create an API key in Google AI Studio using the [official getting-started guide](https://ai.google.dev/gemini-api/docs/get-started). Choose a currently available model that supports structured JSON output in your account; verify its free-tier availability and actual quota in AI Studio. Free access varies by model/project, is not unlimited, and is not guaranteed by this adapter. The code does not select a paid fallback or change billing.

Edit the existing private `.env.demo` (do not regenerate database/JWT secrets):

```dotenv
LLM_PROVIDER=gemini
LLM_API_KEY=replace-with-private-key
LLM_MODEL=replace-with-exact-supported-model-id
LLM_ALLOW_EXTERNAL=true
LLM_TIMEOUT_SECONDS=30
LLM_MAX_RETRIES=0
LLM_MAX_INFLIGHT=2
LLM_MAX_OUTPUT_TOKENS=4096
```

Replace both placeholders before starting. Never commit the key, paste it in chat/screenshots, or put it in a URL. Only `.env*.example` templates belong in Git. Environment variables override env files; remove stale shell overrides if they select another provider. Then run `scripts/demo/compose.sh up -d --build --wait api ai`. If an already running domain edge has cached an old AI-container address after recreation, restart only that edge with `scripts/demo/compose.sh restart edge`.

The API key is sent only in the `x-goog-api-key` header to the fixed TLS host `generativelanguage.googleapis.com`. Model IDs are restricted to a safe path component; redirects and environment HTTP proxies are not followed. Mock mode never exports text. Unknown provider names fail closed rather than labeling mock results as real.

`LLM_ALLOW_EXTERNAL=true` is an operator opt-in, not per-user consent or anonymization. Use synthetic/anonymized CVs for initial tests. Google free-tier data-use conditions must be checked before sending personal CVs. Basic email/phone masking reduces contacts but names, institutions, identifiers and other personal data may remain. The [owned pipeline](cv-analysis-pipeline.md) now records per-analysis consent and checks expected provider/model before export; this remains insufficient to declare full anonymization or legal approval for personal-data use.

## One explicit synthetic live probe

Install the AI service requirements into a Python 3.12+ virtual environment as described by the development workflow. From `services/ai`:

```bash
PYTHONPATH=. .venv/bin/python -m scripts.check_live_provider \
  --env-file ../../.env.demo --allow-live \
  --output ../../artifacts/live-provider-check.json
```

The probe sends at most **one** request with fixed synthetic text and disables retries even when service retries are configured. It writes the redacted report atomically with owner-only permissions. It is never invoked automatically in CI, and was not run with a real key during this implementation. Without the flag, key, model or opt-in it fails before a valid external call. Output contains a passed flag plus timestamp/provider/model/modelVersion/promptVersion and a validated skill count, not key, document text, correlation IDs or raw provider payloads. A failed configured probe writes passed=false so an old success is not reused. Treat a nonzero command exit as failure even if report storage is unavailable. A successful probe proves connectivity/schema validation only; even zero extracted skills is not a quality result. Run the [CM-035 quality protocol](requirements/non-functional-requirements.md) before claiming evaluation passed.

## Runtime contract

`POST /v1/cv/analyze` accepts `text` (1–100,000 characters, nonblank) and optional bounded correlation ID. Extra fields are rejected; validation errors never echo the CV body. Per-request `consent_to_external_processing=true` is required for Gemini; optional `expected_provider`/`expected_model` are checked before any export. The Nest pipeline sends all three from the durable job snapshot. The Gemini adapter sends only contact-minimized text and fixed extraction/schema instructions, no binary CV, account/session IDs, storage key or correlation ID. Document content is user data; no tools, file access, code execution or provider-side action is requested.

The provider must return one naturally completed (`STOP`) candidate and a version identifier. Output is strictly validated: bounded skill/section collections, strings/confidence ranges, unknown-field rejection, no duplicate canonical skill names. Each skill evidence excerpt must be present in both the original and transmitted text after whitespace/case normalization. Invalid/truncated/safety-blocked/malformed/oversized output is an error, never silently repaired with invented data or a mock fallback. Internal thought parts are not returned. Matching remains the separately labeled unchanged rule-based endpoint; this delivery does not claim AI-powered recommendations.

Successful extraction retains the v1 response fields with additive `prompt_version`. Gemini outputs have `provider=gemini`, configured `model`, actual upstream `model_version`, and `prompt_version=cv-evidence-v1`; mock keeps `model=mock-keyword`. Education/experience/project/certificate sections retain the existing string-array contract. A valid evidence substring establishes provenance, not that the skill inference is semantically correct; annotations/evaluation must check that.

## Bounds and failures

- Overall wall-clock deadline: 30 seconds by default, configurable 0.1–45 seconds; covers request, streamed body, retry delays and response processing. Read/connect exceptions are mapped without leaking their details. Network I/O is asynchronous; bounded JSON/validation work is synchronous, so a CPU-bound parse is not preempted mid-operation.
- At most 2 active provider calls per process/event loop by default, configurable 1–4. Excess calls return immediately; no unbounded waiting queue is created. Multiple workers/replicas multiply this limit; distributed quota enforcement is not implemented.
- Zero automatic retries by default. At most one opt-in retry, only after explicit HTTP 502/503/504, with a fixed short delay and the same overall deadline. No retry for 429, read timeout, connection failure, schema error or auth/model rejection. Even a transient-response retry may consume provider quota; keep zero for low-quota evaluation unless deliberately changed.
- Output token cap: 4096 default (512–8192 allowed). Streamed decompressed response bound: 256 KiB. Truncation is a safe failure; no automatic increase in token budget, model or account tier.
- Configuration/missing permission/key/model: 503 `AI_CONFIGURATION_ERROR`.
- Quota: 429 `AI_RATE_LIMITED` with a bounded numeric Retry-After; no fallback.
- Local capacity: 429 `AI_BUSY` with Retry-After 1.
- Deadline/read timeout: 504 `AI_TIMEOUT`.
- Network/upstream non-success: 503 `AI_UNAVAILABLE`.
- Invalid/missing version/truncated/unsupported evidence: 502 `AI_INVALID_RESPONSE`.
- Invalid input: 422 `AI_INVALID_REQUEST`; blank text: 422 `CV_TEXT_EMPTY`.

Errors use safe `error_code`/`message` and no-store; Retry-After appears only where applicable. No raw upstream errors, exception strings, secrets or CV text are logged by this adapter. Health means the HTTP service is up and reports selected provider; it does not validate billing/key/model availability. Do not trigger live provider calls from a health check.

## Verification and integration handoff

Local Ruff and 55 pytest cases passed, including the existing 13 tests and 42 new provider/config/HTTP failure cases. Provider responses in those tests use an injected HTTP transport, not a paid/live model. Runtime image build/health and domain host-routing smoke passed; a separate runtime process confirmed disabled opt-in returns configuration failure without a network call. CI remains deterministic and makes no real-provider calls.

Nest analysis integration must independently enforce owned CV access, parse privately stored bytes, obtain data-use consent, take the same Cv row lock as deletion when queueing, persist model/prompt versions and terminal failures, and expose progress without overwriting confirmed Student skills. Keep #105/#111 and pipeline parent tasks open until their own persistence/real-quality evidence exists. The owned persistence/queue boundary is now documented in [cv-analysis-pipeline.md](cv-analysis-pipeline.md). CM-106's code boundary is delivered, but its live account smoke remains pending credentials; do not record live AI as verified yet.

PR #158's separate mock/parser changes must be rebased while preserving this explicit provider dispatch and safe error boundary; do not restore the old behavior that ran keyword extraction for an arbitrary provider label.

Official API references: [generateContent REST](https://ai.google.dev/api/generate-content), [structured output](https://ai.google.dev/gemini-api/docs/structured-output), [pricing/data-use tiers](https://ai.google.dev/gemini-api/docs/pricing), [account rate limits](https://ai.google.dev/gemini-api/docs/rate-limits). Model availability and quotas must be rechecked in the actual account before evaluation.

## Extraction-quality evidence after connectivity

The [real-provider extraction evaluation](testing/real-ai-extraction-evaluation.md)
adds a fixed 12-case synthetic corpus, proposed held-out split and three-run
measurement protocol. Start with its no-network dry run. Labels require two
actual reviewers, and live mode requires a separate explicit 36-call budget.
Draft labels, mock tests and a passed connectivity probe do not establish real
AI quality; CM-111 remains open until the real evaluation evidence is reviewed.

### Checking local provider configuration

Use `GET /health` for liveness and `GET /health/ready` for configuration
readiness. Mock mode is ready without credentials. Gemini requires explicit
external processing opt-in, a configured model and a nonblank API key.
Incomplete or unsupported configurations return HTTP 503 with
`AI_CONFIGURATION_ERROR`. This check makes no external request. Verifying
account access and upstream availability requires the synthetic live probe.
