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
