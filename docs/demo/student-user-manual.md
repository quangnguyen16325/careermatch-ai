# Student onboarding, CV analysis and job discovery

Updated 2026-11-24. The homepage now opens real routes. This integration reuses the five original `tanthinh24` commits from PR #174 and adds usable Student screens; it does not establish completion of every Student task.

## Open the application

Start the local demo using `scripts/demo/compose.sh up -d --build --wait --wait-timeout 180`.

- Domain demo: `http://careermatch.test:8088/` after the one-time hosts setup in [local-domain-demo](local-domain-demo.md).
- Loopback fallback: open the published web port (`http://localhost:15147/` in the prepared local stack; check `WEB_PORT` in your private `.env.demo`). Default template port is 5173.
- The demo override accepts that one exact localhost web Origin as an additional session Origin. The alias is unavailable unless local-demo mode, local Mailpit and insecure local HTTP cookies are all explicitly enabled. Other ports/hosts, missing Origin and production mode are not granted this exception. The custom domain remains the primary Origin and email-link destination.

Use [synthetic demo identities](sample-data.md). The prepared Student account is `student.alex@careermatch.local`, demo-only password `Password123!`.

## Enter from the homepage

- **Sign in** verifies the backend role and opens Student, Employer or Admin accordingly.
- **Build your profile** opens the Student workspace; anonymous visitors are asked to sign in as Student.
- **Post a role** opens the existing Employer workspace; anonymous visitors are asked to sign in as Employer.
- **Browse jobs** opens published jobs without signing in.
- Each role section opens its matching workspace. The match score in the hero is explicitly an illustrative example, not a live result.

## Create an account

Choose **Create an account**, enter your name/email/password and select Student or Employer. Passwords require 12–128 characters; Admin registration is unavailable. After creation the UI requests a verification email. If email delivery fails, the account remains created and the page offers **Resend verification email**; it does not repeat registration.

For the local demo, view the email in Mailpit (`http://mail.careermatch.test:8088/`). The verification link uses the configured domain, so complete the hosts setup on the browser machine before opening it. After verification, sign in. Tokens and passwords are not stored in browser local/session storage.

## Manage your profile

**My profile** loads your actual account profile. Edit your name, headline, location, biography, career goal and graduation year. Add, edit or remove education, work experience and projects; all profile details are saved together and persist across reloads. Required fields and date ranges are validated before saving, with API validation and version-conflict errors shown without discarding your draft. Use **Reload saved profile** only when you want to reload the latest saved details. The profile API currently supports project name, description and URL; it has no separate technologies field. Manage confirmed skills in the separate **Skill editor**, where changes have their own version-aware save.

## Manage and analyze CVs

1. Choose **My CVs**, select one non-empty PDF/DOCX at most 10 MiB and choose **Upload CV**. Browser hints are checked again by the backend's actual file validation.
2. **Download** retrieves the authenticated file. **Delete** asks for confirmation and makes its owned analyses unavailable.
3. Leave external processing consent unchecked for local analysis. If an external provider is configured, explicitly select the consent checkbox before **Analyze CV**. The provider and model are always selected by the server.
4. The page shows queued/processing/completed/failed state and polls the owned analysis. Its CV/analysis IDs remain in the page URL so reloading can resume status checks; no CV text or credentials are placed there.
5. Review extracted skills, evidence and supported sections. The page names the actual provider/model and labels mock output. Suggestions do not automatically change confirmed skills or the career profile.
6. A polling interruption or two-minute wait offers **Refresh analysis status** without silently starting another job. A scanned image without readable text may fail; use a text-based document for the demo.

The synthetic parser fixture `apps/api/test/fixtures/analysis-readable.pdf` can be uploaded for a reproducible local demonstration. The seeded historical CV may be metadata only; upload a real synthetic file instead of relying on that older entry.

## Explore jobs

Choose **Find jobs** in Student navigation or **Browse jobs** on the homepage. Search title/company/description, filter location, work mode, career category and required skills, and use pagination. **View job** loads current published-job details and required skills from the API. Empty/error states offer clear filters or retry. Students can save published jobs from discovery and manage or remove them in **Saved jobs**; the list is owned by the signed-in Student and reflects server responses.

Applying/withdrawing, personalized recommendations, interviews and the Student notification inbox are separate workflows. This release does not claim live Gemini quality. Employer/Admin retain their existing workflows and [documented preview boundaries](admin-user-manual.md).

## Verification

The focused browser suite `apps/web/e2e/homepage-student.e2e.ts` runs only against a disposable seeded localhost stack. It covers actual registration/email verification, cookie-backed sign-in, profile persistence, upload/download/delete, queued analysis and (with `E2E_ANALYSIS_WORKER_ENABLED=1`) the automatic PDF → Python parser → mock analysis → persisted result round trip. It also tests homepage navigation, job details/search/empty/network recovery, simulated version conflicts, public role limits, and 375px/reduced-motion layout. No live model quality is inferred from mock results.

Example with the default isolated Compose ports:

```bash
E2E_DISPOSABLE=1 E2E_ANALYSIS_WORKER_ENABLED=1 pnpm --filter web test:e2e homepage-student.e2e.ts
```

For custom isolated test ports set `E2E_BASE_URL` and `E2E_MAILPIT_URL`. Enable the actual API worker for this browser check. Docker CI turns it off again before controlled-worker database/race suites. Do not use reset flags or run the mutation suite against shared data.
