# CM-080 user manuals and demo plan

> Update 2026-11-24: this historical execution record predates the sign-in and Admin Users integrations. Use [the final three-role checklist](final-three-role-checklist.md) and [evidence index](report-evidence-index.md) for the current report/demo; other preview boundaries still apply.

Verified 2026-11-22 against an isolated Docker stack with the built Nginx frontend, NestJS and PostgreSQL. This package supersedes the earlier fixture-only baseline descriptions.

## Scope and routes

- `/employer.html`: real company profile, job draft editor, category/skill selection, job search/filter/pagination and lifecycle actions.
- `/applicants.html?jobId=...`: authorized real application list and optional persisted match evidence.
- `/candidate-detail-preview.html?applicationId=...`: despite the retained filename, the default implementation loads real authorized detail/history and persists eligible shortlist decisions.
- `/interviews.html`: real scheduling, candidate response display and explicit final hiring outcomes.
- `/admin.html`: Company verification, Job moderation, Skills and Career categories use APIs. Users/Employers/Reports/Dashboard include preview data/operations and must be labeled as such during the demo.
- `/candidates.html`: general candidate-discovery preview; use the application list above for a persisted recruitment demonstration.
- `docs/student/wireframes/index.html`: actual Student design prototype, independent of production delivery.

There is no frontend login form. Establish the session through the existing login endpoint in Swagger served through the same frontend origin, then open the role workspace. Backend authorization and ownership are authoritative.

## Run order — about 10 minutes

1. Start/seed isolated stack and show Employer company profile (1 minute).
2. Create/edit a draft with a catalog skill/category, reload, submit for approval (2 minutes).
3. Switch to Admin, inspect and approve the submitted job; reload to show persistence (1 minute).
4. Student applies through the authenticated API, then Employer opens that job's Applicants, reviews evidence/profile and shortlists (2 minutes).
5. Schedule an invitation; Student accepts through their API session; Employer records the final human decision; reload (2 minutes).
6. Show catalog duplicate/in-use feedback and company verification; identify account/report preview boundaries (1 minute).
7. Open actual Student wireframe and demonstrate mobile Apply/Withdraw confirmation variants (1 minute).

Use [the walkthrough](mvp-demo-walkthrough.md), [Employer manual](employer-user-manual.md), [Admin manual](admin-user-manual.md) and [sample data](sample-data.md). Automated browser and PostgreSQL execution is in [CM-079](../qa/cm-079-test-execution-report.md). Actual rendered evidence is in [the screenshot manifest](screenshots/README.md).

## Completion evidence

The five automated Chromium scenarios passed against the production frontend and real database; they cover authorization, live verification/catalog CRUD, full recruitment progression, uncertain network handling, advisory scores and mobile overflow checks. The screenshot package captures actual renders and distinguishes API-backed screens from previews. Planned dates do not establish historical execution; all evidence here was produced on 2026-11-22.
