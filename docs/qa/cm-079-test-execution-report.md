# CM-079 integrated workflow execution report

Execution date: 2026-11-22. Environment: Linux, Node 24, pnpm 11.25.0, Chromium, isolated `careermatch-completion` Docker Compose stack with PostgreSQL/pgvector, Redis, NestJS, mock AI, Mailpit and the built React frontend. All records used for browser mutations are synthetic local/demo records. Planned task dates are not execution timestamps.

## Executed checks

- Frontend unit tests: `pnpm --filter web test` — 291 tests passed.
- Backend unit tests: `pnpm --filter api test` — 257 tests passed.
- Backend HTTP/authorization tests: `pnpm --filter api test:e2e` — 58 tests passed. These Nest/Supertest tests use mocked services; they are distinct from the PostgreSQL checks below.
- Chromium integrated workflows: `E2E_DISPOSABLE=1 pnpm --filter web test:e2e` — five scenarios passed against the real API and database. The same suite is run against the built Nginx-served frontend in Docker, with no fixture-only production fallback.
- Workspace lint, TypeScript checks and production builds passed. Two pre-existing recovery test sort warnings are unrelated to these workflows.
- PostgreSQL lifecycle regression: `LIFECYCLE_TEST_DISPOSABLE=1 ... node test/lifecycle.database.mjs` passed apply/review/shortlist/schedule/respond/hiring outcome, omission of private CV storage keys and deterministic scheduling-versus-rejection concurrency.
- PostgreSQL catalog regression: `CATALOG_TEST_DISPOSABLE=1 ... node test/catalog.database.mjs` passed creation, rename, duplicate detection, linked-skill deletion rejection, deletion, missing-record handling and transaction audit checks.

## Browser coverage

1. Anonymous workspace access requires sign-in; an Employer cannot open Admin workspace.
2. Company verification reads live records and approval persists after reload. Concurrent StrictMode consumers share rotating session access without losing the session.
3. Skill creation/edit/delete persists; duplicate names are actionable errors; deleting a linked React skill is rejected; a 390 px viewport has no horizontal overflow.
4. Create a job with a real category and required skill; reload; edit; submit; Admin approves. Abort an Admin mutation and verify that the UI shows an unknown outcome, makes no automatic retry and never claims API confirmation. A Student then applies; Employer opens the real applicant/detail and shortlists; Employer schedules; Student accepts through the authorized API; Employer explicitly records ACCEPTED; reload confirms the final result and removes incompatible actions. The interview view also fits a 390 px viewport.
5. Persisted 91% match evidence for the seeded Backend Intern application is shown as advisory data. A new application without a computed match shows “Not available”. Search, empty and reset states use real records.

## Defects caught and corrected during integration

- Application responses exposed unrelated private CV records. Those records are omitted until an application-bound attachment/consent contract exists.
- Scheduling preflight could resurrect a rejected application. A transaction first acquires a conditional application row update; a stale state aborts the invitation and history writes.
- Separate adapters refreshed rotating cookies concurrently. Guards and adapters now share refresh work and reuse an unexpired bearer in memory while checking current permissions.
- Navigation used the same low quota as login. Refresh has its own bounded quota; the login limit remains unchanged and independent, covered by guard unit tests.
- Demo password hashing and work-mode values did not match runtime contracts. The seed now uses PasswordService and canonical work modes.
- Job transition responses lacked `_count.applications`, causing the UI to reject a successful server mutation. Transitions now return the same relation/count contract as the management list.
- Admin moderation appended success confirmation to unknown network outcomes. It now preserves the uncertainty message.
- Applicant/detail/interview pages were unavailable or fixture-only in production. Their default data sources now use authorized API records and persisted mutations.

## Scope and remaining product work

The existing Admin account-management/report screens and general candidate-discovery screen still have explicitly marked preview/mock operations. Their unit tests verify preview behavior; this report does not claim real account suspension, report persistence, production analytics or a discovery/search API. Student profile/CV wireframes are design artifacts, not delivered Student APIs. Those product features remain separate implementation scope.

There is no sign-in form yet. Tests and the demo establish a session using the existing supported authentication endpoint; real production onboarding is not claimed. Mock AI results are synthetic evidence, not an evaluation of a live model. No historical commit dates or execution dates were fabricated.

## Reproduce

Use an isolated local/demo stack only. Never run fixture seeding or these mutation scenarios against a shared or production database.

```bash
pnpm install --frozen-lockfile
pnpm --filter web exec playwright install chromium
docker compose up -d --build --wait --wait-timeout 180
docker compose exec -T -e NODE_ENV=development -e APP_ENV=development api pnpm exec tsx prisma/seed.ts
E2E_DISPOSABLE=1 pnpm --filter web test:e2e
```

For a non-default web port, add `E2E_BASE_URL=http://localhost:PORT` and configure Compose `WEB_PORT` consistently. `PLAYWRIGHT_CHROMIUM_EXECUTABLE` optionally selects an installed Chromium executable. The tests require the explicit disposable flag and a localhost URL. Browser traces/screenshots on failure are written under `apps/web/test-results/`; the HTML report is `apps/web/playwright-report/`. Both are ignored by Git and uploaded as failure artifacts by Docker CI.

The Node CI job now runs web unit tests as well as API checks. Docker CI runs the PostgreSQL regressions and Chromium suite after seeding disposable fixtures. A final merge requires all checks on the current PR head to pass.
