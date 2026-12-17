# CareerMatch AI web

React, TypeScript, Vite and Tailwind frontend. Use the root [development guide](../../docs/development.md) or [Docker setup](../../docs/docker.md). The API remains authoritative for identity, ownership, transitions and persistence.

## Entry points

- `/`: public landing page.
- `/student?section=recommendations`: authenticated Student recommendations, with ranked published jobs and advisory match evidence.
- `/employer.html`: Employer company profile and job editor/management.
- `/applicants.html?jobId=...`: Employer application list, filters and advisory ranking evidence. Without a query parameter, choose an owned job.
- `/candidate-detail-preview.html?applicationId=...`: authorized application detail/history and supported status actions. The retained filename does not mean its default data source is a fixture.
- `/interviews.html`: persisted interview invitations, Student response display and explicit human hiring outcomes.
- `/admin.html`: Admin workspace with live company verification, job moderation and skill/category catalogs.
- `/candidates.html`: legacy URL alias for the API-backed Applicant Workflow; Employer navigation uses a single “Candidates” entry at `/applicants.html`.

Employer and Admin sign in at `/sign-in.html`; the `workspace` query parameter is only a navigation hint. The UI verifies the role from the backend session before routing and does not offer Admin registration or role selection. Backend APIs remain responsible for authorization. See [demo accounts](../../docs/demo/sample-data.md) for the disposable demo setup.

## Authentication and account access

- `POST /api/v1/auth/login` accepts normalized email and a 12–128 character password. A successful response supplies an access token and sets the rotating refresh token as an HttpOnly cookie. Login, refresh and logout require the configured frontend `Origin`.
- `POST /api/v1/auth/refresh` uses the cookie and no request body; `GET /api/v1/auth/me` verifies the current bearer identity and role. Workspace guards revalidate direct navigation and restored pages. Concurrent guards and API adapters share the same refresh request. Access tokens stay in memory; the frontend does not persist access or refresh tokens in local or session storage.
- `POST /api/v1/auth/logout` revokes the cookie-backed session. The UI clears the in-memory token before the request and redirects to sign in even when the server cannot confirm logout. A later protected-route visit rechecks the backend session.
- `/forgot-password.html` calls `POST /api/v1/auth/forgot-password`; `/resend-verification.html` calls `POST /api/v1/auth/resend-verification`. Their generic acknowledgement means the request was accepted, not that an email was delivered.
- Email links use `/verify-email#token=...` and `/reset-password#token=...` (the `.html` entry points are also recognized). The frontend reads the single-use token from the URL fragment and immediately removes the fragment from browser history before calling `POST /api/v1/auth/verify-email` or displaying the reset form for `POST /api/v1/auth/reset-password`.
- Backend registration exists for Student and Employer accounts, but this frontend has no registration form. Admin accounts are provisioned by the organization; there is no Admin self-registration. Recovery endpoints are rate-limited by the API. The frontend maps authentication failures to safe messages without exposing backend details.

Roles are read from `/auth/me`, never selected by the user. Employer and Admin workspaces reject anonymous and mismatched roles. A browser guard improves navigation but is not a security boundary; every protected API operation must enforce its own role and ownership rules.

## Integrated business flows

**Company:** `GET/POST/PATCH /companies/my`. Supported fields are name, description, website, location and taxCode; verification fields are read-only to Employer. Logo/contact/industry/size fields are not represented as persisted API values.

**Jobs:** `GET /jobs/my`, `GET /jobs/my/:id`, `POST /jobs`, `PATCH /jobs/:id`, submit-approval/withdraw/close transitions and draft deletion. The editor requires title 3–255 and description 10–10,000 characters. Category and standardized skill choices load from the public catalogs. Work modes are ONSITE/HYBRID/REMOTE. The management list uses API search/status/pagination and server-confirmed actions.

**Student recommendations:** `/student?section=recommendations` calls the Student-only `GET /api/v1/students/me/recommendations` endpoint. Published jobs are ranked by the server before pagination. Cards show the advisory score, matched skills, missing required skills, and explanation; scores are skill-comparison references only, not hiring decisions or employment guarantees. Missing-profile, missing-skills, no-published-jobs, loading, validation, and API-failure states remain distinct. Recommendations use confirmed profile skills and are recalculated on read.

**Employer candidate workflow:** `/applicants.html` is the primary API-backed entry, and `/candidates.html` remains as a compatible alias. The list uses `GET /applications?jobId&page&pageSize&search&status`; search and status filters plus pagination are server-side. The backend caps pageSize at 50 and searches candidate full name/email. Score filter/sort controls are omitted because the API has no global score query contract; supplied score and ranking evidence remain visible as advisory data and are never calculated in the frontend. Selecting a candidate opens `/candidate-detail-preview.html?applicationId=...`; the list search, job, status and page are retained when returning. Detail/history uses `GET /applications/:id`, with Employer company ownership enforced by the backend. Status actions use `POST /applications/:id/review`, `/shortlist`, `/accept` and `/reject` only for transitions currently allowed by backend rules. Optional notes/reasons follow DTO limits (review/shortlist/accept: 1000 characters; reject: 2000). The UI does not expose removal from shortlist, since no matching backend operation exists. `SHORTLISTED` and `INTERVIEW` applications can open `/interviews.html?applicationId=...`; interview eligibility, scheduling and ownership are still checked by the API. No application-bound CV contract exists, so details do not expose an unrelated latest CV or private storage key.

**Interviews/outcomes:** `POST/GET /applications/:id/interviews`, Student accept/decline API responses, and `POST /applications/:id/outcome`. Invitations require a schedule at least one hour ahead and 15–180 minutes. Outcome selection supports ACCEPTED/REJECTED and requires explicit human confirmation. Employer cannot respond as Student. Final-state actions disappear after reloading confirmed server state.

**Admin:** Users is connected to `GET /admin/users?page&limit&role&status&search`, `GET /admin/users/:id`, and `PATCH /admin/users/:id/status`. Requests use the in-memory Admin bearer session. Backend roles are `STUDENT`, `EMPLOYER`, `ADMIN`; account statuses are `ACTIVE`, `SUSPENDED`, `PENDING_VERIFICATION`. Status updates accept only `ACTIVE` or `SUSPENDED` and an optional reason. The backend prevents suspending Admin accounts and the current Admin account, and revokes active sessions when suspending. Lists use `{ items, total, page, limit, totalPages }`; filters and search are server-side. Details show the returned profile and recent audit logs. UI status changes are confirmed only after a valid API response. If a PATCH outcome is unknown, refresh account data before another decision.

The Reports section uses `GET /admin/reports?page&limit&status&targetType`, `GET /admin/reports/:id`, and `PATCH /admin/reports/:id/status`. The backend requires the Admin role; list responses use `{ items, total, page, limit, totalPages }`. Supported report statuses are `OPEN`, `REVIEWING`, `RESOLVED`, `DISMISSED`; target types are `JOB`, `COMPANY`, `USER`. Search and date ordering are client-side for the currently loaded page only because the list API does not define search or sort query parameters. Status and target-type filters and pagination are server-side. Report responses contain IDs, target type, reason, status, creation time and nullable resolution time; they do not include reporter profile/contact data, target display names, separate detail text or handling history. `resolutionNotes` is optional and the backend records it in audit metadata, but the report detail response does not return that audit history. A PATCH result is reflected only after the server confirms it; uncertain outcomes require a GET refresh before another mutation.

The Admin Dashboard reads `GET /admin/dashboard/metrics` (the Admin-only `GET /admin/dashboard/summary` route is an alias returning the same service response). One request supplies user totals and role counts, company verification counts, job counts, application totals/status counts, report status counts, and up to six newest audit records. These are database-wide aggregate counts with no date range in the current contract. The dashboard displays the returned audit action, entity reference, timestamp and actor email when present. It does not derive a processed percentage, report target-type distribution, recent registrations, or job detail rows because the dashboard response does not provide those datasets. API zeroes remain visible as zero; malformed or missing contract fields show an error instead of mock values. Loading, retry, and request-cancellation behavior is handled in the dashboard.

Other live Admin areas include `/admin/companies`, `/admin/companies/:id/verify`, `/admin/jobs`, `/admin/jobs/:id/moderate`, and skill/category CRUD.

**Admin company verification:** The Admin workspace has one production verification entry, **Company verification**; the former preview-only Employers section has been removed. The queue uses `GET /api/v1/admin/companies?page&pageSize&status&search` (Admin bearer session; search is supported by the backend for company name and tax code). Details are mapped from the queue item because the backend does not expose a separate Admin company-detail or verification-history endpoint. The response contains company information and employer/job counts, not employer personal profile details. The UI shows `verifiedAt` only when the API provides it. Decisions use `PATCH /api/v1/admin/companies/:id/verify` with `status` (`VERIFIED` or `REJECTED`) and optional `reason`; backend transitions are PENDING→VERIFIED/REJECTED, VERIFIED→REJECTED (revoke), and REJECTED→VERIFIED (verify again). Reject reasons must contain at least 10 trimmed characters and are capped at 1000. The queue refreshes from the server after a decision; verification state and audit history remain backend-authoritative.

## Preview boundaries

Admin Dashboard metrics, report counts, job aggregates and recent audit events now come from the Admin Dashboard API. The Admin company-verification workflow is API-backed; the old mock-based Employers verification UI and fixture data have been removed. The Reports section and Admin Users also read from and update data through backend APIs. The old mock-based Candidate Management modules remain in the source tree for legacy/test dependencies, but the Employer `/candidates.html` route now renders the same API-backed Applicant Workflow as `/applicants.html`. Development fixture data-source classes remain test helpers; applicant/detail/interview entry points default to backend sources in both development and production.

Student designs are also available as a separate [interactive wireframe artifact](../../docs/student/wireframes/README.md); the wireframes are references, while the live Student pages use authenticated APIs for their data.

## Commands

Requirements declared by the root package: Node.js `>=24.15.0` and pnpm `>=11` (the package manager field is `pnpm@11.25.0`). Install dependencies from the repository root with `pnpm install --frozen-lockfile`. The root Vite configuration uses `VITE_API_URL` when set and otherwise defaults to same-origin `/api/v1`; local Vite proxies that prefix to `http://localhost:3000`. For Docker, use the root [Docker setup](../../docs/docker.md) so the browser and API share the configured origin and cookie policy.

From the repository root:

```bash
pnpm --filter web dev
pnpm --filter web typecheck
pnpm --filter web lint
pnpm --filter web test
pnpm --filter web build
```

These are the actual `apps/web` scripts (`typecheck`, `lint`, `test`, `build`). There is no separate web integration-test script; API contract behavior is covered by Vitest client tests and browser workflows.

The Vite development proxy forwards `/api/v1` to API port 3000. In Docker, Nginx serves the built multi-entry application and proxies API/Swagger through the same origin. Configure `VITE_API_URL`, Compose `WEB_PORT` and backend `WEB_ORIGIN` consistently; do not use Docker service names in browser URLs.

For browser regression against an isolated seeded local stack:

```bash
pnpm --filter web exec playwright install chromium
E2E_DISPOSABLE=1 pnpm --filter web test:e2e
```

Set `E2E_BASE_URL` for another localhost web port. An optional `PLAYWRIGHT_CHROMIUM_EXECUTABLE` selects an installed browser. Browser tests mutate synthetic data, require the disposable flag and produce ignored failure artifacts in `test-results/` and `playwright-report/`. CI runs web unit tests plus the browser scenarios against the built full stack.

To list browser tests without launching a browser, run `E2E_DISPOSABLE=1 pnpm --filter web exec playwright test --list`. For a failure, inspect the error context and trace under `apps/web/test-results/`; use `pnpm --filter web exec playwright show-trace <path-to-trace.zip>` when browser tooling is available. E2E runtime is verified only after the browser tests actually complete. Responsive and keyboard checks not explicitly represented by an automated test still require manual browser verification at representative mobile, tablet and desktop widths.

The Admin User Management E2E uses a real Admin session for route protection and stubs only `/api/v1/admin/users` responses so its lock/unlock workflow does not mutate seeded account data. The Admin Reports E2E uses a real Admin session and stubs `/api/v1/admin/reports` to verify list filters, pagination, details and server-confirmed status updates without changing seeded reports. The Admin Dashboard E2E stubs `/api/v1/admin/dashboard/metrics` to verify KPI mapping, recent activity, navigation and retry without changing database records.

See [execution evidence](../../docs/qa/cm-079-test-execution-report.md), [role manuals](../../docs/demo/demo-plan.md) and [actual screenshots](../../docs/demo/screenshots/README.md).
