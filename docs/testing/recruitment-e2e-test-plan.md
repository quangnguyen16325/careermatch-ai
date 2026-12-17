# Recruitment E2E Test Plan and Test Specifications (CM-030)

## 1. Overview & Objectives
This test plan defines the End-to-End (E2E) verification strategy for the CareerMatch AI recruitment engine, covering student applications, employer candidate evaluations, interview scheduling, admin moderation, and real-time event delivery.

## 2. Test Scope & Roles
- **Student Persona**: Account verification, job search, application submission, application withdrawal, interview acceptance/decline, notification receipt.
- **Employer Persona**: Company registration, verification queue submission, job draft authoring, applicant reviewing, candidate shortlisting, interview proposal, hiring outcome entry.
- **Admin Persona**: Company verification, job approval/moderation, user suspension, violation report resolution, platform metric monitoring, audit log review.

## 3. Test Cases Specification

| ID | Title | Precondition | Procedure | Expected Result |
|---|---|---|---|---|
| TC-REC-01 | Student Apply to Published Job | Job is `PUBLISHED`, Student profile exists | `POST /jobs/:id/apply` with valid payload | Status `201 Created`, Application status `SUBMITTED`, Outbox event queued |
| TC-REC-02 | Prevent Duplicate Application | Application already exists | Re-submit apply request for same job | Status `409 Conflict`, error `APPLICATION_ALREADY_EXISTS` |
| TC-REC-03 | Prevent Apply to Closed Job | Job status is `CLOSED` | Attempt to apply | Status `400 Bad Request`, error `JOB_NOT_ACCEPTING_APPLICATIONS` |
| TC-REC-04 | Student Withdraw Application | Application is `SUBMITTED` | `POST /applications/:id/withdraw` | Status `200 OK`, Application status `WITHDRAWN` |
| TC-REC-05 | Employer Review Applicant | Application is `SUBMITTED` | `POST /applications/:id/review` | Status `200 OK`, Application status `REVIEWING` |
| TC-REC-06 | Employer Shortlist Candidate | Application is `REVIEWING` | `POST /applications/:id/shortlist` | Status `200 OK`, Application status `SHORTLISTED` |
| TC-REC-07 | Schedule Interview | Application is `SHORTLISTED` | `POST /applications/:id/interviews` | Status `201 Created`, Interview status `PROPOSED` |
| TC-REC-08 | Candidate Accept Interview | Interview is `PROPOSED` | `POST /interviews/:id/accept` | Status `200 OK`, Interview status `ACCEPTED` |
| TC-REC-09 | Candidate Decline Interview | Interview is `PROPOSED` | `POST /interviews/:id/decline` with reason | Status `200 OK`, Interview status `DECLINED` |
| TC-REC-10 | Record Hiring Acceptance | Application has completed interview | `POST /applications/:id/outcome` with `ACCEPTED` | Status `200 OK`, Application status `ACCEPTED` |
| TC-REC-11 | Admin Verify Company | Company is `PENDING` | `PATCH /admin/companies/:id/verify` | Status `200 OK`, status `VERIFIED`, AuditLog recorded |
| TC-REC-12 | Admin Moderate Job | Job is `PENDING_APPROVAL` | `PATCH /admin/jobs/:id/moderate` | Status `200 OK`, status `PUBLISHED`, AuditLog recorded |
| TC-REC-13 | Admin Suspend User | Target user is `ACTIVE` student/employer | `PATCH /admin/users/:id/status` with `SUSPENDED` | Status `200 OK`, user `SUSPENDED`, sessions revoked |
| TC-REC-14 | Guard Admin Self-Suspension | Target user is current Admin | Attempt to suspend self | Status `400 Bad Request`, error `CANNOT_MODIFY_SELF_STATUS` |
| TC-REC-15 | Submit & Resolve Report | Valid Job target exists | `POST /reports` then `PATCH /admin/reports/:id` | Status `201` -> `200`, report marked `RESOLVED` |

## 4. Execution Environments
- **Unit & HTTP Integration**: Vitest run with NestJS testing module and supertest (`pnpm --filter api test`, `test:e2e`).
- **Database Concurrency**: Disposable PostgreSQL in Docker compose (`node test/recruitment.database.mjs`, `node test/admin.database.mjs`).
- **Browser Workflows**: Playwright in Chromium against containerized full stack (`E2E_DISPOSABLE=1 pnpm --filter web test:e2e`).
