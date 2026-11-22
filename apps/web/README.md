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

## Source layout

- `src/App.tsx` and `src/main.tsx` — landing page and common application styles.
- `src/employer.tsx`, `src/candidates.tsx`, `src/admin.tsx` — protected workspace entry points.
- `src/components/ui/` — shared Button, Card, PageHeader, and StatusBadge components.
- `src/components/layout/` — shared employer workspace layout.
- `src/features/auth/` — session refresh and current-user lookup used by protected workspaces.
- `src/features/navigation/` — workspace role checks, active-link matching, and protected layout.
- `src/features/employer/` — company profile, jobs, candidates, and mock data.
- `src/features/admin/` — admin dashboard and moderation pages with mock data.

## Data and integration status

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
