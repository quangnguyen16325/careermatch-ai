# CM-080 User Manual and MVP Demo Plan

Status date: 2026-11-22  
Branch: `tho/feature/cm-080-user-manual-demo`  
Base snapshot: `a5000ffe53e38ccb958fda4a8add4d9a6ea5912b` (local `origin/develop`; fetch was unavailable, so this may not be the latest remote state)

## Purpose and audience

This package guides an MVP walkthrough of the Employer and Admin web workspaces. It is for a demo operator, Employer user, Admin user, and reviewer. It documents only screens and behavior present on this branch's base. It does not promote frontend preview behavior to production functionality.

## Routes and access

| Role     | Route                | Access check                                                    | Screen scope on this base                                    |
| -------- | -------------------- | --------------------------------------------------------------- | ------------------------------------------------------------ |
| Public   | `/` or `/index.html` | Public                                                          | Landing page                                                 |
| Employer | `/employer.html`     | `RoleProtectedLayout` requires backend identity role `EMPLOYER` | Company Profile and Job Management preview                   |
| Employer | `/candidates.html`   | `RoleProtectedLayout` requires backend identity role `EMPLOYER` | Candidate list/detail preview                                |
| Admin    | `/admin.html`        | `RoleProtectedLayout` requires backend identity role `ADMIN`    | Dashboard, Users, Employers, Job moderation, Reports preview |

The browser obtains a session by `POST /api/v1/auth/refresh`, then verifies identity with `GET /api/v1/auth/me`. When `VITE_API_URL` is unset, the frontend uses `/api/v1`. This gate controls page presentation; backend authorization remains authoritative. There is no login UI in this frontend.

## Feature inventory and data status

| Area                                   | Role                 | Status on this base                       | Notes / dependency                                                                                                                                                          |
| -------------------------------------- | -------------------- | ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Company Profile                        | Employer             | Available in frontend with mock data      | Form validates local fields and updates local preview state. Company API exists, but this screen is not connected to it here.                                               |
| Job Management / Job Editor            | Employer             | Available in frontend with mock data      | Search/filter, view/edit, draft/publish labels and close interactions update local preview state. Required-skill selector and API persistence are not present on this base. |
| Applicant list and candidate details   | Employer             | Available in frontend with mock data      | Search/filter/sort/pagination, details, status, notes and history are preview data. No applicant ranking/match evidence API is integrated.                                  |
| Company verification                   | Admin                | Available in frontend with mock data      | Employer management preview displays verification states and actions. Real Admin company list/verify APIs exist but are not wired to this screen on this base.              |
| Job approval/moderation                | Admin                | Available in frontend with mock data      | Queue, detail and moderation interactions are local preview state. Real Admin job moderation APIs exist but are not wired to this screen on this base.                      |
| Skill Catalog                          | Admin                | Backend API available; UI not implemented | Public skill read and Admin skill create exist. Do not claim a catalog administration screen.                                                                               |
| Career Categories                      | Admin                | Backend API available; UI not implemented | Read and Admin category CRUD APIs exist. No corresponding Admin screen on this base.                                                                                        |
| Account management                     | Admin                | Available in frontend with mock data      | User list and status interactions are local preview state; no integrated account-management screen/API flow here.                                                           |
| Report handling / analytics            | Admin                | Available in frontend with mock data      | Report filtering/details/actions and dashboard values are preview state; report/analytics API is absent.                                                                    |
| Interview scheduling / hiring outcomes | Employer / Candidate | Not implemented as integrated workflow    | Recruitment data/state definitions exist, but there is no integrated interview/hiring-outcome UI/API on this base.                                                          |

Relevant APIs found in the repository include `GET /api/v1/admin/companies`, `PATCH /api/v1/admin/companies/:id/verify`, `GET /api/v1/admin/jobs`, `PATCH /api/v1/admin/jobs/:id/moderate`, Employer job routes under `/api/v1/jobs`, and catalog routes under `/api/v1/skills`, `/api/v1/categories`, and `/api/v1/admin/...`. Their existence does not mean the preview screens call them.

## Demo environment

Use the repository's local development stack described in [Docker setup](../docker.md) or [development guide](../development.md). The web dev server is normally `http://localhost:5173`; API base is normally `http://localhost:3000/api/v1`. Configure a demo account/session through the supported authentication flow before opening protected routes. This frontend has no login UI. Use disposable local data only; never demonstrate with production credentials, personal records, or production mutation endpoints.

## Demo data requirements

Use synthetic records and clearly label the walkthrough as preview. Existing `mockEmployerData.ts`, `mockCandidates.ts`, and `mockAdminData.ts` are separate fixtures. Their states do not synchronize across workspaces, so do not imply that approving an Admin queue item changes the Employer job list or that a report action is persisted. A consistent synthetic scenario and exact walkthrough are in [MVP demo walkthrough](./mvp-demo-walkthrough.md), with field values in [sample data](./sample-data.md).

## Screenshot plan

Screens to capture if a browser and valid demo session are available:

1. Employer Company Profile view and validation error.
2. Employer Job Management list and Job Editor validation.
3. Employer Candidate list filters and Candidate Details.
4. Admin dashboard and active section navigation.
5. Admin company verification preview and rejection validation.
6. Admin job moderation preview and report details.
7. Protected workspace loading, unauthenticated, forbidden, and unavailable states.

The capture manifest is [screenshots/README.md](./screenshots/README.md). No screenshot is marked verified unless actually captured and inspected. At this point, screenshots are not captured.

## Related documentation

- [Employer user manual](./employer-user-manual.md)
- [Admin user manual](./admin-user-manual.md)
- [MVP demo walkthrough](./mvp-demo-walkthrough.md)
- The CM-079 workflow test plan is on a separate feature branch and is not included in this base snapshot.
- [Recruitment API contract](../recruitment-api.md)
- [Authorization guide](../authorization.md)
