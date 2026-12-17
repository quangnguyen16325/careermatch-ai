# CM-048 final report evidence index

Prepared 2026-11-24. This is an appendix/traceability index for the team's existing report, not a competing report or a certification of all project scope. Source Charter/WBS/report links remain in [project-baseline](../project-baseline.md). Planned dates and commit counts do not prove historical execution or effort.

## Architecture to present

React/Nginx serves the role workspaces and forwards API/Socket.IO traffic to the modular Nest API. PostgreSQL stores accounts/sessions, profiles/CV metadata, recruitment state/history, notifications/outbox and audit events. Private CV bytes live in a shared Docker volume; Redis coordinates realtime delivery. FastAPI exposes an independent mock CV-analysis/matching boundary. Backend auth/ownership controls access; UI route guards are supplementary. A human Employer records the final hiring decision.

Use [architecture](../architecture.md), [identity data design](../identity-data-design.md), [recruitment data design](../recruitment-data-design.md), [transaction invariants](../architecture/concurrency-and-transaction-invariants.md) and [API contracts](../api-contracts.md). Read implementation-status notes before describing a proposed integration as delivered.

## Traceable delivery evidence

- Authentication/verification/recovery: [sessions](../sessions.md), [account recovery](../account-recovery.md), current sign-in/recovery screens from merged [PR #165](https://github.com/quangnguyen16325/careermatch-ai/pull/165). Refresh cookies remain HttpOnly; never include them or bearer tokens in report screenshots.
- Career profile and skills: [PR #157](https://github.com/quangnguyen16325/careermatch-ai/pull/157), [owned versioned API](../student-profile-api.md). Includes optimistic concurrency; not a claim that the complete Student frontend is delivered.
- Private CV storage: [PR #159](https://github.com/quangnguyen16325/careermatch-ai/pull/159), [storage contract](../cv-storage-api.md). Real bytes, ownership, bounded validation and cleanup/retry; upload does not automatically analyze a CV.
- Employer/application integration: [PR #166](https://github.com/quangnguyen16325/careermatch-ai/pull/166), [recruitment API](../recruitment-api.md), [QA execution](../qa/cm-079-test-execution-report.md), [role manuals](demo-plan.md).
- Admin: [management API](../admin-management.md) and API-backed user management from [PR #167](https://github.com/quangnguyen16325/careermatch-ai/pull/167). Do not infer that every dashboard/report widget is persisted just because backend endpoints exist.
- Notifications: [notification contract and test commands](../notifications.md); Docker CI runs database and cross-replica realtime checks.
- AI: [PR #156](https://github.com/quangnguyen16325/careermatch-ai/pull/156) adds schemas/fixtures. Unmerged AI PRs are not delivered evidence. Mock provider success is not live-model accuracy or end-to-end CV analysis integration.
- CM-046: [real private-access checks](../testing/cm-046-private-access.md). CI artifact `private-access-evidence` contains named redacted execution results. Reference the exact run URL/revision, not a copied pass count from a previous revision.
- CM-047: [local-domain demo](local-domain-demo.md) with verified host routing, browser sessions/CV/mail/WebSocket and local recovery evidence. On 2026-11-24 the project owner chose local-only demonstration instead of public staging. The [public staging preparation](../staging-operations.md) remains optional; do not claim a public deployment.

## Evidence collection before submission

Attach the exact successful CI run for the final report revision, private-access JSON artifact and migration/health output. Retain local execution timestamps and distinguish unit, HTTP-with-mocks, real PostgreSQL/filesystem and browser tests. Use [existing screenshot manifest](screenshots/README.md) with capture dates; historical screenshots do not demonstrate a newer screen. Add current screenshots only after actually opening/capturing the relevant revision.

The current CM-046 local run passed 37 named cases on 2026-11-24; API unit and HTTP regression totals were 395 and 146 on base develop plus that regression. Those counts are revision-specific; the PR/CI are authoritative after merge. Public staging HTTPS has not been deployed and is outside the selected local demo scope. No performance SLA, security certification or external email-delivery claim follows from these results.

## Limitations and report corrections

Keep incomplete Student UI, live AI extraction/matching integration, unknown-outcome UI states, malware scanning/storage quotas and the local-only deployment scope visible in the report. The new sign-in and Admin user management supersede earlier November 22 documents that called these absent/preview; other preview sections remain subject to their own verification. Semantic matching/pgvector availability does not prove embeddings are populated or production recommendations are implemented.

This index assembles existing evidence and adds reproducible demo instructions. Approval/signatures, final academic formatting, presentation slides and teacher rubric scoring remain the team's responsibility; do not silently alter the existing shared report or invent sign-off.
