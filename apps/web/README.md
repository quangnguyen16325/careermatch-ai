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
