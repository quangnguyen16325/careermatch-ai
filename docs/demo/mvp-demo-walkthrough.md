# MVP demo walkthrough

> Update 2026-11-24: this historical execution record predates the sign-in and Admin Users integrations. Use [the final three-role checklist](final-three-role-checklist.md) and [evidence index](report-evidence-index.md) for the current report/demo; other preview boundaries still apply.

Date verified: 2026-11-22. Use only [synthetic local data](sample-data.md). Detailed field and state instructions are in the role manuals.

## Establish sessions

Open Swagger through the frontend origin, for example `http://localhost:5173/docs`. Login with the relevant seeded role, then open its workspace in the same browser. The frontend currently has no sign-in form. An Employer opening Admin should see Access not permitted; an anonymous browser should see Sign in required.

## Persisted recruitment story

1. Employer opens `/employer.html`, checks the real company verification state and creates a uniquely named job draft. Select Software Development and a standardized skill such as React. Save, reload, edit and save again. Expected: the same record ID and updated fields persist.
2. Employer chooses Submit for approval and confirms. Expected: Pending approval; no direct self-publishing.
3. Admin logs in, opens Job moderation and inspects the exact job. Approve and publish, then reload/filter Published. Expected: server-confirmed publication.
4. Student logs in through Swagger and calls `POST /api/v1/applications` with that published `jobId` and an optional cover letter. Expected: one SUBMITTED record. An application with no computed match must not show a fake score.
5. Employer logs back in, chooses Applicants on that job, opens View candidate, reads the profile/history and confirms Add to shortlist. Reload. Expected: SHORTLISTED and the stored history. No unrelated CV file/path is exposed.
6. Employer opens Interviews, selects that application, schedules at least an hour ahead for 15–180 minutes and sends the invitation. Student logs in through Swagger and calls `POST /api/v1/interviews/:id/accept` (or `/decline` with an optional reason). Employer reloads. Expected: actual candidate response, not an Employer impersonating Student.
7. Employer chooses Record hiring outcome, selects Accept or Reject, reviews and confirms. Reload. Expected: final outcome/history remain and another incompatible hiring action is unavailable. AI did not make this decision.

## Failure branch and preview boundaries

The automated browser regression aborts an Admin mutation request and verifies an unknown-outcome message, no automatic retry and no false API confirmation. It also verifies duplicate skill names and linked-skill deletion rejection. See the executable suite and [execution report](../qa/cm-079-test-execution-report.md).

Show the account/report/discovery screens only as previews; their state is not evidence of persisted account suspension or report triage. Show the Student HTML wireframe as an actual design artifact, not a working Student frontend/API.

## Stop the demo

Use `docker compose down` to stop services without deleting volumes. Preserve a useful local demo database; do not run destructive seed/reset flags to prepare a presentation. Screenshots and their exact capture metadata are in [screenshots](screenshots/README.md).
