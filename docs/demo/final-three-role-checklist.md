# CM-048 reproducible three-role report demo

For the selected custom-domain setup, follow [local-domain-demo](local-domain-demo.md): replace localhost URLs below with `http://careermatch.test:8088`, and use `scripts/demo/compose.sh` instead of bare `docker compose`. Mailpit is `http://mail.careermatch.test:8088`; AI docs are `http://ai.careermatch.test:8088/docs`.

Use only an isolated local/demo database and synthetic CVs. This checklist extends the [existing walkthrough](mvp-demo-walkthrough.md) with current sign-in, profile and CV APIs. Never reset shared data to make a demo pass.

## Before the session

- Record `git rev-parse HEAD` on reviewed develop and the successful CI run. Check the [evidence index](report-evidence-index.md) and current limitations.
- Start `docker compose up -d --build --wait --wait-timeout 180`, then `python3 scripts/smoke-stack.py`. On an explicitly disposable demo instance, follow [sample-data](sample-data.md) for synthetic seed setup. Avoid `SEED_RESET`, `SEED_DISPOSABLE` and `down -v` on useful/shared data.
- Confirm frontend `http://localhost:5173`, Swagger through `http://localhost:5173/docs`, Mailpit `http://localhost:8025` and AI docs `http://localhost:8001/docs`. Mailpit catches mail locally; AI docs are a service boundary, not the user app.
- Use the seeded Admin/Employer/Student identities and demo-only password from [sample-data](sample-data.md). Use sign-in at `/sign-in.html` for supported Student/Employer/Admin workspace navigation. Student profile, CV analysis and public job discovery also have integrated screens; see [the Student manual](student-user-manual.md). For Student profile/CV API steps, authorize in same-origin Swagger with that Student's bearer token; do not project/capture the token.
- Confirm synthetic `cv.pdf`/`cv.docx` is available. Do not upload a real member's CV to create report evidence.

## Student — profile, CV and privacy (3 minutes)

1. GET `/api/v1/students/me/profile`, retain its version. PATCH one career field with `expectedVersion`; GET again and confirm persistence/version increment. Repeat a save with the old version: expect 409, then reload. Do not overwrite automatically.
2. POST `/api/v1/students/me/cvs` with one supported file; show metadata only. List, then download through authorized Swagger/fetch and confirm exact file contents. No storageKey or public URL should appear.
3. Sign in as the other Student and attempt download using the first CV ID: expect 404; Employer/Admin expect 403. Restore owner session, confirm file remains, DELETE it, then demonstrate 404 after successful deletion.
4. Explain that stored CV, completed analysis and confirmed skills are separate states; uploading is not evidence that AI analysis ran.

## Employer and Admin — recruitment (5 minutes)

1. Employer opens `/employer.html`, checks company verification and creates a uniquely named draft using a real category/skill. Reload and show persistence; submit for moderation.
2. Admin signs in, opens `/admin.html` Job moderation, approves that exact job and reloads. Show forbidden access if an Employer opens an Admin-only workspace/API.
3. Student applies to that published job through Swagger. Employer opens that job's Applicants, views the owned application/profile and shortlists; reload confirms stored status/history. New unscored applications must show unavailable evidence, not a fabricated score.
4. Employer schedules an interview at an eligible future time. Student accepts via API; Employer reloads and records a human hiring outcome. Show final persisted history and notification/inbox update.
5. Admin opens the API-backed Users section. Show a synthetic non-admin account and current server-backed status; never lock the only Admin to demonstrate a guard. Label other preview/report/metric widgets according to actual integration.

## Authentication and evidence (2 minutes)

- Show sign-in/recovery UI and local sink email using synthetic identities. Do not expose reset tokens in screenshots; recovery links are sensitive.
- Sign out, confirm a private API rejects the old access session. Show the redacted CM-046 JSON artifact, named cases and exact CI run rather than executing a destructive regression against demo users.
- Explain actual failure behavior: expired session 401, wrong role 403, foreign CV 404, oversize 413, invalid file 415, stale profile 409, storage failure 503.
- State that the selected deployment scope is local with custom domains, as verified in [local-domain-demo](local-domain-demo.md). Do not present it as public hosting; public staging/HTTPS is optional outside the current demo scope.

## Fallback and shutdown

If a workflow fails, retain the error/reference and show the last verified CI artifact with its revision/date; do not describe a screenshot or mock as a live success. Keep the prior synthetic record IDs for a retry and avoid duplicate mutations after uncertain network outcomes. If time is short, prioritize the persisted Employer/Admin recruitment flow and the Student CV ownership check.

End with `docker compose down` to stop services while retaining volumes. Remove only synthetic temporary downloads and keep the report evidence package free of bearer tokens, cookies, private paths and real personal data.
