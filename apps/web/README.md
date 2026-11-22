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

## Admin catalog administration (CM-073)

The Admin workspace adds **Skills** and **Career categories** sections. Both read from the catalog API; catalog changes use the existing Admin endpoints and are not mock previews.

- Skills: search `GET /api/v1/skills?search=&limit=100`; create with `POST /api/v1/admin/skills`. The form trims the name and enforces the backend's 1–100 character limit. A duplicate name (`409 SKILL_NAME_EXISTS`) is shown as a recoverable form error. The backend currently has no skill update or delete endpoint, so the UI does not offer those actions. Behavior for deleting a skill used by jobs or student profiles is also undefined by an Admin API contract.
- Career categories: list with `GET /api/v1/categories` (including linked job counts); create with `POST /api/v1/admin/categories`; edit with `PATCH /api/v1/admin/categories/:id`; delete with `DELETE /api/v1/admin/categories/:id`. Search filters the loaded category list in the browser because the list endpoint has no search parameter. Category names are 2–100 characters and descriptions are optional up to 500 characters. Duplicate names (`409 CATEGORY_NAME_EXISTS`), categories in use (`400 CATEGORY_IN_USE`), and missing categories (`404 CATEGORY_NOT_FOUND`) have user-facing feedback. Deletion is disabled when the returned linked-job count is nonzero; the API remains authoritative if the count changed after loading.
- Admin mutations use the existing refresh-cookie session flow to obtain a short-lived Bearer token. Backend routes enforce the `ADMIN` role; the browser workspace guard is not a security boundary.
- Skills and categories show loading, empty, error, retry, validation, and success states where applicable. Keyboard-accessible dialogs use the shared native `Modal` component.

Run frontend checks from the repository root with `pnpm --filter web typecheck`, `pnpm --filter web lint`, `pnpm --filter web test`, and `pnpm --filter web build`. Prettier can check changed files with `pnpm exec prettier --check <files>`. The current test harness has unit tests for catalog API contracts, validation, error mapping, and category filtering; it does not have a React DOM or browser E2E runner. Verify the Admin sections manually at mobile, tablet, and desktop widths before release.

**CM-073 is not complete against full Skill CRUD expectations:** Skill update/delete and the contract for skills already referenced by jobs or student profiles require backend work and follow-up frontend integration/tests. No Skill Edit/Delete controls are exposed until those APIs exist.
