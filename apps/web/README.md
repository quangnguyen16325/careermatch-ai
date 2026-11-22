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
