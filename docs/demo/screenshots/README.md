# CM-080 screenshot evidence

Captured and reviewed on 2026-11-22 using Chromium against the **built Nginx frontend**, NestJS and an isolated PostgreSQL demo database. These are actual rendered screenshots, not mockups. Exact timestamp, environment and filenames are in [capture-manifest.json](capture-manifest.json).

Desktop captures use 1440×1000; mobile captures use 390×844. Job-editor captures target the form element so the validation messages and controls remain visible. Candidate detail captures show the visible portion of a scrollable modal. All captured views were checked for JavaScript errors and horizontal document overflow. A contact-sheet review covered the initial 21 captures; the two confirmed-outcome captures were reviewed separately; detailed review included mobile candidate detail and desktop validation.

## API-backed screens

- Company profile and job management: [desktop](employer-company-jobs-desktop.png), [mobile](employer-company-jobs-mobile.png).
- Actual job-editor field validation: [desktop](job-editor-validation-desktop.png), [mobile](job-editor-validation-mobile.png).
- Applicant list and advisory persisted match evidence: [desktop](applicant-ranking-desktop.png), [mobile](applicant-ranking-mobile.png).
- Authorized candidate profile, history and supplied evidence: [desktop](candidate-detail-desktop.png), [mobile](candidate-detail-mobile.png). No unrelated private CV is exposed.
- Interview schedule, candidate response and human-outcome workspace: [desktop](interviews-desktop.png), [mobile](interviews-mobile.png).
- Confirmed final human decision from a persisted E2E application: [desktop](hiring-outcome-confirmed-desktop.png), [mobile](hiring-outcome-confirmed-mobile.png).
- Company verification queue: [desktop](company-verification-desktop.png), [mobile](company-verification-mobile.png).
- Job moderation queue: [desktop](job-moderation-desktop.png), [mobile](job-moderation-mobile.png).
- Skill CRUD/search: [desktop](skill-catalog-desktop.png), [mobile](skill-catalog-mobile.png).
- Career-category administration: [desktop](career-categories-desktop.png).

## Preview-only screens

- [Account-management preview](accounts-preview-desktop.png).
- [Report-triage/analytics preview](reports-preview-desktop.png).

These two images show frontend fixture/preview behavior and do not prove server persistence, account suspension or production analytics.

## Access states

- [Anonymous session requires sign-in](guard-unauthenticated.png).
- [Employer denied access to Admin workspace](guard-forbidden.png).

All records shown are seeded synthetic demo accounts or identified preview fixtures. Images contain no login response, bearer token, refresh cookie or CV storage key. Screenshots establish rendered state; actual mutation persistence, race protection and authorization are verified separately by [CM-079 tests](../../qa/cm-079-test-execution-report.md).
