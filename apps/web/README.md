# CareerMatch AI web frontend

React 19, TypeScript, Vite, Tailwind CSS 4, and Lucide React frontend for the CareerMatch AI application.

## Pages and workspace roles

- `/` or `/index.html` — public landing page.
- `/employer.html` — Employer company profile and job management; requires the `EMPLOYER` role.
- `/candidates.html` — Employer candidate search, review, and application status management; requires the `EMPLOYER` role.
- `/admin.html` — Admin dashboard, users, employers, job moderation, and reports; requires the `ADMIN` role.

Employer navigation links between `/employer.html` and `/candidates.html`. Admin sections are selected within `/admin.html`; they are not separate routes. The Vite dev server serves these HTML entry points directly (default: `http://localhost:5173`).

## Authentication and protected workspaces

Each Employer/Admin HTML entry wraps its workspace in `RoleProtectedLayout`. The layout starts in a loading state and does not render restricted page content until the session check succeeds. `workspaceSession.ts` sends `POST /auth/refresh` with browser credentials, then uses the returned short-lived access token in memory to request `GET /auth/me`. The role returned by the current backend identity response determines workspace access; role values from a URL or local storage are not used.

- A missing or expired session (`401`) shows the unauthenticated state. There is no login UI in this frontend; the user must establish a session using the supported authentication flow.
- A permission response (`403`) or a verified role mismatch shows the forbidden state.
- Network errors, unsuccessful unexpected responses, and malformed session responses fail closed and show the workspace unavailable state with a retry action.

Set `VITE_API_URL` to the API base URL, including `/api/v1` if needed. When it is unset, the frontend uses `/api/v1`. The Vite development server proxies `/api/v1` to `http://localhost:3000`; configure the API host or proxy for other environments. The API must allow the frontend origin and credentials according to the backend session configuration.

The browser guard controls workspace presentation and navigation only. It does not replace authorization: backend endpoints must independently verify the session, role, ownership, and permissions for every protected operation.

## Run and verify

From the repository root:

```sh
pnpm --filter web dev
pnpm --filter web typecheck
pnpm --filter web lint
pnpm --filter web test
pnpm --filter web build
```

On Windows, use `pnpm.cmd` as the command prefix. Tests use Vitest. There is currently no browser E2E or React DOM test environment configured.

## Employer Job Draft Editor (CM-070)

The Employer workspace includes a Job Draft editor for creating and updating drafts. The editor validates data before submitting, preserves entered values when an API request fails, and displays a success message only after the API confirms the save. Editing is available for jobs in `DRAFT` or `REJECTED` status; the backend changes an edited `REJECTED` job back to `DRAFT`. The server remains authoritative if a job status changes while the editor is open.

The current editor fields are title, description, location, work mode, career category, and skills. Backend validation requires a title of 3–255 characters and a description of 10–10,000 characters. Location is optional and limited to 255 characters. Work mode is optional (`ONSITE`, `HYBRID`, or `REMOTE`), and category is an optional UUID. Required skill IDs must be UUIDs with no duplicates. Each skill's `required` value is a boolean (defaults to `true` in the API), and weight is between 0.1 and 10 (defaults to `1`). Blank optional values are omitted on create and sent as `null` on update when the user clears them.

### Integrated API contract

Job endpoints require an Employer session and a Bearer access token. The frontend reuses the workspace session refresh flow; it does not store a token in local storage.

- `POST /api/v1/jobs` creates a `DRAFT`. The Employer profile and associated Company profile must exist. The response contains the created job, including category and skills.
- `GET /api/v1/jobs/my?page=&pageSize=&search=&status=` lists the current Employer's jobs using `{ data, meta }` pagination. The editor currently loads all pages for the workspace list.
- `GET /api/v1/jobs/my/:id` loads an Employer-owned job with category and skill relations for editing.
- `PATCH /api/v1/jobs/:id` updates an owned job only while it is `DRAFT` or `REJECTED`. A `CANNOT_EDIT_JOB` response is shown as a stale-status error; the Employer must reload before trying again.
- `GET /api/v1/skills?search=&limit=` searches the public Skill Catalog and returns an array of skill records. Search is debounced and in-flight requests are aborted when the query changes. Already selected skills remain separate from search results.

Career category IDs are supported by the Job API, but the category catalog is not connected to this editor yet; create mode therefore has no category choices. This issue does not implement publication, moderation, Company Profile editing, Candidate Management, or Skill Catalog administration. The Job API integration is real; the Company Profile panel on the Employer workspace still uses mock data in this frontend.

### Job Editor verification

Run the frontend tests with `pnpm --filter web test`. Focused suites include `job-editor/validation.test.ts`, `skillSelection.test.ts`, `skillCatalogApi.test.ts`, `jobApi.test.ts`, and `requestVersion.test.ts`. Typecheck, lint, and build commands are listed above.

Manual smoke check when an Employer session and Company Profile are available:

1. Open `/employer.html`, create a draft with minimum-length title and description, then verify it appears in Job Management.
2. Search for a catalog skill, add it, change Required/Optional and Weight, save, reopen the draft, and confirm the selection is restored.
3. Edit a draft, clear optional fields, save, and verify the cleared values remain empty after reload.
4. Try invalid title, description, location, category, skill ID, and weight values and confirm submission is blocked with a field error.
5. Simulate API/network failures and verify the form data remains available; reload after an ownership or status error.

These are manual steps, not browser E2E results. The current test setup uses Vitest without React DOM/browser automation, so visual responsiveness, keyboard interaction, real session/ownership behavior, and end-to-end API workflows have not been verified in a browser here.

## Source layout

- `src/App.tsx` and `src/main.tsx` — landing page and common application styles.
- `src/employer.tsx`, `src/candidates.tsx`, `src/admin.tsx` — protected workspace entry points.
- `src/components/ui/` — shared Button, Card, PageHeader, and StatusBadge components.
- `src/components/layout/` — shared employer workspace layout.
- `src/features/auth/` — session refresh and current-user lookup used by protected workspaces.
- `src/features/navigation/` — workspace role checks, active-link matching, and protected layout.
- `src/features/employer/` — company profile, jobs, candidates, and mock data.
- `src/features/admin/` — Admin dashboard and account, employer, and report screens; Job moderation uses the live Admin jobs API.

## Admin job moderation

The Job moderation section in `/admin.html` loads live records from the Admin jobs API. It is protected by the existing Admin workspace session check and the API independently requires the `ADMIN` role.

### Queue and details

- `GET /api/v1/admin/jobs` returns `{ data, meta }` with `total`, `page`, `pageSize`, and `totalPages`.
- Supported query parameters are `page` (minimum 1), `pageSize` (1–100), `status`, `companyId`, and `search`. Search matches the job title or company name. The UI requests 20 records per page and defaults to `PENDING_APPROVAL`.
- The detail dialog uses fields included in the queue response. There is no separate Admin job detail endpoint in the current API contract, and no moderation history or previous rejection reason is shown because the list contract does not provide it.
- Loading, empty, network/API error, retry, and pagination states are handled in the frontend. Search and status filters remain in place when a list request is retried.

### Decisions and transitions

The UI offers only the transitions supported by the backend workflow:

| Current job status            | Admin action         | Result      |
| ----------------------------- | -------------------- | ----------- |
| `PENDING_APPROVAL`            | Approve              | `PUBLISHED` |
| `PENDING_APPROVAL`            | Reject with reason   | `REJECTED`  |
| `PUBLISHED`                   | Close                | `CLOSED`    |
| `PUBLISHED`                   | Reject with reason   | `REJECTED`  |
| `DRAFT`, `REJECTED`, `CLOSED` | No moderation action | —           |

Decisions use `PATCH /api/v1/admin/jobs/:id/moderate` with `{ status, reason? }`. Reject reasons are trimmed and must contain 10–1000 characters. Approve and close do not require a reason. The UI checks the current state and the API enforces state transitions; a stale-state response is shown as an error and is not presented as success.

A successful PATCH is confirmed by the API before the UI shows success and refreshes the current queue query. If the PATCH response is lost or malformed, the outcome is treated as unknown: the UI does not automatically resubmit and reloads the queue for review. If PATCH succeeds but GET refresh fails, the UI distinguishes the saved decision from the failed refresh.

### Verification

Run these commands from the repository root:

```sh
pnpm --filter web test
pnpm --filter web typecheck
pnpm --filter web lint
pnpm --filter web build
```

The unit tests cover API query construction, bearer authentication, response validation, backend error propagation, moderation payloads, rejection reason boundaries, and the status/action matrix. The frontend package does not currently include a React DOM or browser E2E test harness. Before release, manually verify the Admin queue at mobile, tablet, and desktop widths; keyboard opening/closing of details and decision dialogs; rejection validation; and loading, API failure, retry, stale-status, and refresh-failure behavior against an Admin-enabled backend session.

The queue and decision API are live integrations; other Admin dashboard, user, employer, and report screens still use mock data/frontend state. Browser E2E and a live API session were not verified by the unit/build checks above.

## Data and integration status

Employer, candidate, Admin account, employer, report, and dashboard screens use local mock data and frontend state; those business actions are not persisted to backend APIs. Admin Job moderation is the exception and uses the live list and moderation endpoints documented above. The protected workspace shell also calls the authentication API endpoints described above. There is no login UI or browser end-to-end coverage yet. The workspace session request verifies identity for presentation; server-side authorization remains mandatory for protected data and actions.

- `src/features/employer/job-management/` — Employer job-list API, response validation, status/action rules, and pagination helpers.
- `src/features/admin/` — admin dashboard and moderation pages with mock data.

## Data and integration status

Employer job list and close actions call the backend; company profile, candidate, and admin business screens still use local mock data and frontend state. There is no login UI or browser end-to-end coverage yet. The workspace session request verifies identity for presentation; server-side authorization remains mandatory for protected data and actions.

## Employer Job Management (CM-071)

The Employer workspace at `/employer.html` loads job postings from the signed-in Employer's company. It displays backend status, title, location, work mode, category, last updated time, and application count. The details dialog shows the description and skill list returned by the API. Loading, empty, filtered-empty, and recoverable error states are distinct.

### API and status rules

- `GET /api/v1/jobs/my?page=&pageSize=&search=&status=` lists only the current Employer's jobs. The UI requests paginated `{ data, meta }` responses with a page size of 20. Search is by title and status filtering uses the backend `JobStatus` enum. Previous/Next follows `meta`; out-of-range pages are clamped after a filtered result changes the page count.
- Employer actions are displayed by status and call the existing backend endpoints only after confirmation:

  | Backend status     | Employer action in this list  | Endpoint                                                                                                                   | Result                                                  |
  | ------------------ | ----------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
  | `DRAFT`            | Submit for approval           | `POST /api/v1/jobs/:id/submit-approval`                                                                                    | `PENDING_APPROVAL`; backend requires a verified company |
  | `DRAFT`            | Delete draft                  | `DELETE /api/v1/jobs/:id`                                                                                                  | Draft is deleted                                        |
  | `PENDING_APPROVAL` | Withdraw to draft             | `POST /api/v1/jobs/:id/withdraw`                                                                                           | `DRAFT`                                                 |
  | `PUBLISHED`        | Close job                     | `POST /api/v1/jobs/:id/close`                                                                                              | `CLOSED`                                                |
  | `REJECTED`         | No editor action in this list | Backend supports draft editing via `PATCH /api/v1/jobs/:id`, but the persisted CM-070 editor is not present on this branch |
  | `CLOSED`           | No Employer action            | Backend does not allow direct reopen                                                                                       |

  Mutation success is shown only after a successful backend response. The list is refreshed while retaining the current search/status query; if refresh fails, the returned server state is retained locally and the notice identifies the refresh failure. Submit, withdraw, delete, and close are not mock actions.

- The API requires an Employer session. The frontend reuses the HttpOnly refresh-cookie flow and sends the short-lived access token as a Bearer token. Backend checks remain authoritative for Employer role and company ownership.
- Backend enforces Employer role and company ownership for every mutation. State-transition errors, authorization/session errors, missing jobs, server errors, malformed responses, and network failures show safe messages. A `COMPANY_NOT_VERIFIED` response on submission explains the verification prerequisite.

CM-070's persisted Job Draft editor is not part of this branch's base because its feature branch was not merged into `develop` at implementation time. This list does not claim to create or edit jobs. Company Profile editing remains preview-only on this screen.

### Manual verification checklist

With a backend and an authenticated Employer account:

1. Open `/employer.html` and verify that the list uses the current Employer's API response; compare titles, statuses, locations, work modes, categories, update dates, and application counts.
2. Search a title and combine it with each status filter. Confirm the results and total/page metadata update.
3. Move through multiple pages, confirm Previous/Next disable at boundaries, then apply a filter while on a later page and confirm the page resets or clamps to a valid result.
4. Open and close a job details dialog using its controls and Escape; confirm the list query remains unchanged.
5. For a Draft job, cancel submission/deletion confirmations and verify no mutation occurs. Confirm submission with a verified company, then verify it becomes Pending approval; try an unverified company and confirm the backend error is shown. Confirm deleting a Draft removes it from the list.
6. For a Pending approval job, confirm withdraw and verify it returns to Draft. For a Published job, cancel/confirm close and verify the response status and filtered list update.
7. Try a stale or inaccessible job and simulate 401/403, 404, 400, 5xx, malformed response, and network errors. Verify there is no false success and Retry works.
8. Review the layout at mobile, tablet, and desktop widths and operate search, filter, pagination, details, and action confirmations with the keyboard.

Automated checks cover pure status/action/query helpers and API request/response handling. They do not render React components. The manual steps above have not been run as browser E2E; visual responsive behavior, keyboard interaction, and live Employer ownership/session flows remain unverified in a browser.

Job Draft create, read, update, Employer job listing, and Skill Catalog search use the API contracts described above. Other Employer, candidate, and admin business screens use local mock data and frontend state; their business actions are not persisted to backend APIs. The protected workspace shell also calls the authentication API endpoints described above. There is no login UI or browser end-to-end coverage yet. The workspace session request verifies identity for presentation; server-side authorization remains mandatory for protected data and actions.

Employer, candidate, and most admin business screens use local mock data and frontend state. The Admin Company Verification Queue is an exception: it reads and updates company verification through the Admin Companies API described below. The protected workspace shell also calls the authentication endpoints above. There is no login UI or browser end-to-end coverage yet. The workspace session request verifies identity for presentation; server-side authorization remains mandatory for protected data and actions.

## Admin Company Verification Queue

The queue is available in the Admin workspace and is backed by the Admin Companies API. It supports searching by company name or tax code, filtering by verification status, pagination, viewing the company fields returned by the API, and making verification decisions. Queue results are not sourced from mock data.

### API contract

Both endpoints require an authenticated `ADMIN` role and use the current workspace session's Bearer access token:

- `GET /api/v1/admin/companies?page=&pageSize=&status=&search=` returns `{ data, meta }`. `page` starts at 1, `pageSize` is 1–100 (default 20), `status` is an optional verification status, and `search` matches company name or tax code.
- `PATCH /api/v1/admin/companies/:id/verify` accepts `{ "status": "VERIFIED" | "REJECTED", "reason"?: string }` and returns the updated company record. A successful decision causes the frontend to request the queue again; search and status filters are retained.

The backend permits `PENDING → VERIFIED`, `PENDING → REJECTED`, `VERIFIED → REJECTED` (revoke verification), and `REJECTED → VERIFIED` (verify again). Repeating the current status is not allowed. Rejection requires a reason containing at least 10 characters after trimming. The DTO caps the reason at 1000 characters. The frontend validates these constraints before sending; the backend remains authoritative.

The queue handles the documented `400` transition/reason errors, `401` unauthenticated, `403` forbidden, and `404` company-not-found responses, along with network and service failures. A stale transition or uncertain mutation outcome offers a queue reload. If PATCH succeeds but the subsequent GET fails, the interface distinguishes the saved decision from the stale list and offers retry without repeating the mutation.

### Tests and manual QA

Run the frontend checks from the repository root:

Employer, candidate, and admin business screens use local mock data and frontend state. Their business actions are not persisted to backend APIs. The protected workspace shell does call the authentication API endpoints described above. There is no login UI or browser end-to-end coverage yet. The workspace session request verifies identity for presentation; server-side authorization remains mandatory for protected data and actions.

## CM-079 workflow test status

The CM-079 test plan and execution report are in `../../docs/qa/cm-079-workflow-test-plan.md` and `../../docs/qa/cm-079-test-execution-report.md`.

- Company verification and Admin job moderation have API controllers/services and automated unit coverage. Nest/Supertest authorization tests exercise the actual Admin list routes with a mocked session service and mocked domain services; this is not a live database integration test.
- Applicant review and interview scheduling do not have integrated Employer/Candidate API controllers or screens in the base used for CM-079. Recruitment transition helpers are unit tested, but they do not prove applicant or interview workflows.
- Admin report handling is frontend mock/preview state in this base; there is no report API. It is not counted as API integration coverage.
- `apps/web` has Vitest utility tests but no React DOM, Playwright, Cypress, or browser E2E harness. Responsive and visual browser workflows remain unverified.

Run API unit tests with `pnpm --filter api test`, API E2E tests with `pnpm --filter api test:e2e` when the configured test environment is available, and frontend utility tests with `pnpm --filter web test`. Do not run database-backed workflow tests against a non-disposable database.

## CM-076 interview scheduling and outcomes

The Employer workspace includes `/interviews.html` (also linked as **Interviews** in Employer navigation). It is a frontend development preview while interview, candidate-response, and hiring-outcome APIs are unavailable.

- The API repository currently defines a Prisma `Interview` model (`applicationId`, `scheduledAt`, `durationMin`, `meetingUrl`, `location`, `status`, and `notes`), an `InterviewStatus` enum (`PROPOSED`, `ACCEPTED`, `DECLINED`, `COMPLETED`, `CANCELLED`), and interview transition rules. It does not currently register an Interview controller/module or expose interview endpoints.
- In development, the page loads explicitly labeled synthetic fixtures. Creating an invitation updates only in-memory preview state; it does not send an invitation or persist data. Production does not load fixture data and shows that interview APIs are unavailable.
- The form interprets `datetime-local` values in the browser's local time zone and converts the entered value to an ISO timestamp for its preview model. It validates a selected preview application, parseable date/time, positive whole-minute duration, and safe HTTP(S) meeting URL. These client-side usability rules are not a substitute for a backend DTO; future API owners must confirm duration, datetime, URL, and scheduling rules. The frontend does not reject past dates because no such rule was confirmed.
- Candidate response rendering distinguishes a pending response from missing response data and displays only values provided by the source. The Prisma status enum supports `ACCEPTED` and `DECLINED`, but there is no response API or response timestamp/reason contract. No Employer action can accept or decline on a Candidate's behalf.
- Hiring outcomes are human-entered free text in the preview. No hiring-outcome model, endpoint, persistence, or status enum is currently defined. The preview requires an outcome label, asks for confirmation, prevents duplicate submission, and keeps changes in memory only. It does not infer hiring decisions from AI or match scores.
- Employer ownership/authorization for interview operations is not implemented or verified by an interview endpoint. The page is wrapped in the existing Employer workspace session guard, but the backend must enforce ownership and role for all future APIs.

CM-074 and CM-075 feature branches were not ancestors of the accepted `origin/develop` snapshot (`a5000ff`) when CM-076 was started. The interview preview is therefore standalone and does not copy their implementation. It currently uses development-only application choices from the interview fixtures; integration with a real applicant list remains pending.

### Manual preview checklist

1. Start the frontend with `pnpm --filter web dev` and open `http://localhost:5173/interviews.html` using an Employer session.
2. Confirm invitations show candidate, job, interview status, local schedule, and response state.
3. Try an empty application, invalid date/time, non-positive/fractional duration, and malformed meeting URL; confirm field errors appear and the form values remain available.
4. Create a valid preview invitation and confirm the UI says it was not sent or saved to a server.
5. Review fixture Accepted/Declined/Pending responses and confirm no response controls are offered to the Employer.
6. Record an outcome, cancel confirmation, then confirm a development-only outcome; verify the label/notes remain preview state only.
7. Repeat at mobile, tablet, and desktop widths and navigate the form and confirmation dialog by keyboard.
8. Build production and verify fixture names and synthetic strings are absent from `dist/assets`.

These manual browser checks have not been run as part of this change. The repository does not currently configure browser E2E or React DOM component tests. Available checks are `pnpm --filter web test`, `pnpm --filter web typecheck`, `pnpm --filter web lint`, `pnpm --filter web build`, and Prettier. Required future APIs/contracts are: Employer-owned application/interview reads, interview invitation creation, Candidate accept/decline response and response metadata, human hiring-outcome read/write, and corresponding authorization and validation/error behavior.

## CM-075 candidate detail preview

The standalone `/candidate-detail-preview.html` entry is a development preview for the candidate detail and shortlist experience while CM-074 and the required backend contracts are pending. It is separate from the candidate list and does not copy or depend on CM-074 implementation code.

- The preview fixture contains synthetic profile, CV metadata, match explanation, and status-history values. It is loaded only in Vite development mode. Production uses an unavailable data source and does not substitute fixture records.
- A CV link is rendered only when the data source provides an authorized HTTPS or same-origin URL. The current fixture provides no URL, and no CV file is bundled.
- Match score and evidence are display-only values supplied by the data source. The frontend does not calculate scores or ranking evidence.
- Shortlist add/remove is available only in development preview. It requires confirmation, updates in-memory preview state, and is not persisted. Production has no shortlist mutation API and exposes no working shortlist action.
- The status timeline displays only entries supplied by the data source; it does not create status history.

The required integration contracts are not present in the current backend: Employer-readable application/candidate detail, authorized CV access, match explanation/evidence, shortlist mutation, and application status-history APIs. Until those contracts exist, this preview does not complete CM-075 acceptance criteria and must not be treated as real applicant data or a production workflow.

For manual development preview, start Vite with `pnpm --filter web dev` and open `http://localhost:5173/candidate-detail-preview.html`. Browser interaction and responsive behavior have not been verified by an automated browser runner in this task.

## Applicant list and ranking preview (CM-074)

The `/applicants.html` Employer workspace entry is a development preview for applicants scoped to a selected job. The current fixture source exposes a sample job and sample applications only in Vite development mode. Sample names use `.test` email addresses, and the page labels records and ranking details as development fixtures. Production builds use an unavailable data source and do not fall back to fixture records.

Applicant UI consumes the `ApplicantDataSource` boundary in `src/features/employer/applicants/applicantDataSource.ts`. The boundary returns a job and its applicants; a future backend adapter can implement that interface once the API contract is agreed. No applicant list, Employer-visible match score, or ranking evidence endpoint is integrated at this time. The Prisma models alone are not a frontend API contract.

The preview supports candidate name/email search, application-status and supplied-score filtering, sorting by submission time or supplied score, and client-side pagination. Score filters and sorting use only the score value in the selected data source. The frontend does not calculate match scores or infer ranking evidence. Evidence is shown only when the data source supplies it and is explicitly marked as sample content in the development preview.

### CM-074 verification

From the repository root, run:

```sh
pnpm --filter web test
pnpm --filter web typecheck
pnpm --filter web lint
pnpm --filter web build
pnpm exec prettier --check apps/web/src/features/employer/applicants apps/web/src/applicants.tsx apps/web/applicants.html
```

Relevant tests cover development-vs-production data-source selection, combined search/status/score filters, score sorting, pagination boundaries, and stale-request invalidation. The repository has no React DOM or browser E2E harness, so keyboard, responsive rendering, Employer session behavior, and live backend integration require manual/browser verification after API integration.

Backend work needed before this preview can become a real applicant-ranking feature:

- Define an Employer-authorized applicant list route scoped to a Job owned by the current Employer, including query DTO, pagination/filter/sort contract, and response fields.
- Define which candidate profile fields Employers may read and the authorization/error behavior for missing or non-owned Jobs.
- Expose the current match score to the authorized Employer with its semantics, freshness/version, and null/unavailable behavior.
- Define ranking evidence fields and their meaning (for example matched/missing skills and explanation) instead of relying on Prisma storage shape.

Until those contracts exist, CM-074's real-data Acceptance Criteria remain pending; the frontend preview must not be presented as backend-integrated.

## Admin catalog administration (CM-073)

The Admin workspace adds **Skills** and **Career categories** sections. Both read from the catalog API; catalog changes use the existing Admin endpoints and are not mock previews.

- Skills: search `GET /api/v1/skills?search=&limit=100`; create with `POST /api/v1/admin/skills`. The form trims the name and enforces the backend's 1–100 character limit. A duplicate name (`409 SKILL_NAME_EXISTS`) is shown as a recoverable form error. The backend currently has no skill update or delete endpoint, so the UI does not offer those actions. Behavior for deleting a skill used by jobs or student profiles is also undefined by an Admin API contract.
- Career categories: list with `GET /api/v1/categories` (including linked job counts); create with `POST /api/v1/admin/categories`; edit with `PATCH /api/v1/admin/categories/:id`; delete with `DELETE /api/v1/admin/categories/:id`. Search filters the loaded category list in the browser because the list endpoint has no search parameter. Category names are 2–100 characters and descriptions are optional up to 500 characters. Duplicate names (`409 CATEGORY_NAME_EXISTS`), categories in use (`400 CATEGORY_IN_USE`), and missing categories (`404 CATEGORY_NOT_FOUND`) have user-facing feedback. Deletion is disabled when the returned linked-job count is nonzero; the API remains authoritative if the count changed after loading.
- Admin mutations use the existing refresh-cookie session flow to obtain a short-lived Bearer token. Backend routes enforce the `ADMIN` role; the browser workspace guard is not a security boundary.
- Skills and categories show loading, empty, error, retry, validation, and success states where applicable. Keyboard-accessible dialogs use the shared native `Modal` component.

Run frontend checks from the repository root with `pnpm --filter web typecheck`, `pnpm --filter web lint`, `pnpm --filter web test`, and `pnpm --filter web build`. Prettier can check changed files with `pnpm exec prettier --check <files>`. The current test harness has unit tests for catalog API contracts, validation, error mapping, and category filtering; it does not have a React DOM or browser E2E runner. Verify the Admin sections manually at mobile, tablet, and desktop widths before release.

**CM-073 is not complete against full Skill CRUD expectations:** Skill update/delete and the contract for skills already referenced by jobs or student profiles require backend work and follow-up frontend integration/tests. No Skill Edit/Delete controls are exposed until those APIs exist.

## Admin report triage and analytics (CM-078)

The Admin Reports section is available from `/admin.html` → **Reports**. It presents the local report preview as a responsive table on larger screens and cards on smaller screens. Admins can search report content, filter by status and reported item type, sort by submission date, and open a report detail dialog with its handling history.

The preview workflow supports these status transitions:

- `Open` → `Reviewing`
- `Reviewing` → `Resolved` or `Dismissed`

Starting a review accepts an optional note. Resolving or dismissing requires a decision note of at least 10 non-whitespace characters. The dialog asks for confirmation before applying the transition. Applying an action updates the in-memory preview list and handling history only; it does not persist to a server and the interface labels these changes as preview-only.

The dashboard analytics are derived from the same report list used by triage. It shows total reports, counts by status, the processed rate, status distribution, and Job/Account target distribution. Processed means `Resolved` plus `Dismissed`; the displayed rate is rounded to the nearest whole percent of valid reports. Rows with unsupported status or target type are excluded from metrics, and invalid submission dates are omitted from the date series. Loading, empty, and error data states are distinct; current workspace data is mock preview data, not an API response.

### CM-078 verification

Run checks from the repository root:

```sh
pnpm --filter web typecheck
pnpm --filter web lint
pnpm --filter web test
pnpm --filter web build
```

Vitest covers API request/response handling, rejection-reason boundaries, supported status transitions, errors, and aborted GET responses. The repository does not configure a browser E2E or React DOM interaction test environment. Before release, manually verify the queue at mobile and desktop widths, keyboard navigation and Escape/focus behavior in details/decision dialogs, confirmation/disable behavior while submitting, and decision refresh/retry against an Admin session and running API.

Manual browser checklist (not covered by the current automated test setup):

- **Desktop:** search by report ID, reason, target, or reporter; combine filters; change sort order; open/close details; exercise each permitted status transition and cancel/confirm dialogs.
- **Tablet:** check that filters wrap, list controls remain reachable, and analytics cards/bars fit without clipping.
- **Mobile:** check report cards, detail and action dialogs, focus/keyboard operation, and that no page-level horizontal overflow hides controls.
- **All sizes:** verify empty data, no matching filters, and workspace loading/error presentations when those states are supplied.

The repository has Vitest unit tests but no configured browser E2E or React DOM component-test environment. Responsive layout, focus behavior, and dialog cancellation therefore require manual browser verification. Once backend report and analytics APIs are available, replace the local preview source with the agreed API contract, handle server authorization/errors, and add integration coverage; do not treat the current frontend preview actions as persisted moderation.

## Admin account management

Open `/admin.html` and select **Users** to view the mock account list. Search matches account names and email addresses without case sensitivity. Role and account-status filters can be combined with the search, and **Reset filters** clears all criteria.

Active accounts offer **Lock** and suspended accounts offer **Unlock**. Pending accounts cannot use either action. Both actions require a reason; whitespace is trimmed and an empty reason is rejected. The dialog identifies the account and shows validation or operation errors beside the reason field. Successful actions display a status announcement and add an item to the local admin activity list.

These actions only update in-memory demo state. The success message explicitly says that no real account was changed, and a page reload restores the mock data. There is currently no account lock/unlock API endpoint or agreed API contract. The frontend can map operation errors such as `401` (session expired), `403` (insufficient permission), validation errors, and service failures if a future caller supplies them, but the demo action does not make an account API request; real authorization and these server responses are not verified here.

Unit tests cover account search and filters, action-reason validation, permitted account states, demo success messages, operation error mapping, and leaving the account list unchanged for a failed result. Browser-based responsive, keyboard, and screen-reader behavior has not been verified because this frontend does not currently include a browser E2E or DOM component-test runner.
