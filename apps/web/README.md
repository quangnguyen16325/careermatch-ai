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

Employer, candidate, and admin business screens use local mock data and frontend state. Their business actions are not persisted to backend APIs. The protected workspace shell does call the authentication API endpoints described above. There is no login UI or browser end-to-end coverage yet. The workspace session request verifies identity for presentation; server-side authorization remains mandatory for protected data and actions.

## CM-075 candidate detail preview

The standalone `/candidate-detail-preview.html` entry is a development preview for the candidate detail and shortlist experience while CM-074 and the required backend contracts are pending. It is separate from the candidate list and does not copy or depend on CM-074 implementation code.

- The preview fixture contains synthetic profile, CV metadata, match explanation, and status-history values. It is loaded only in Vite development mode. Production uses an unavailable data source and does not substitute fixture records.
- A CV link is rendered only when the data source provides an authorized HTTPS or same-origin URL. The current fixture provides no URL, and no CV file is bundled.
- Match score and evidence are display-only values supplied by the data source. The frontend does not calculate scores or ranking evidence.
- Shortlist add/remove is available only in development preview. It requires confirmation, updates in-memory preview state, and is not persisted. Production has no shortlist mutation API and exposes no working shortlist action.
- The status timeline displays only entries supplied by the data source; it does not create status history.

The required integration contracts are not present in the current backend: Employer-readable application/candidate detail, authorized CV access, match explanation/evidence, shortlist mutation, and application status-history APIs. Until those contracts exist, this preview does not complete CM-075 acceptance criteria and must not be treated as real applicant data or a production workflow.

For manual development preview, start Vite with `pnpm --filter web dev` and open `http://localhost:5173/candidate-detail-preview.html`. Browser interaction and responsive behavior have not been verified by an automated browser runner in this task.
