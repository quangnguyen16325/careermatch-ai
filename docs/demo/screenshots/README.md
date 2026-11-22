# CM-080 Screenshot Evidence Manifest

## Capture status

**No screenshots have been captured or visually verified for this package.** The current execution environment has no browser automation or interactive browser capture tool. Do not treat this manifest, the walkthrough, or source inspection as visual QA evidence.

Store future reviewed captures in this directory only after a human or browser runner has actually captured and inspected them. Do not commit credentials, session cookies, real personal data, or unreviewed browser state.

## Capture checklist

| Evidence ID | Screen / state                                                       | Route              | Suggested viewport | Status       | File | Browser / date | Review notes                                             |
| ----------- | -------------------------------------------------------------------- | ------------------ | ------------------ | ------------ | ---- | -------------- | -------------------------------------------------------- |
| SS-01       | Employer Company Profile                                             | `/employer.html`   | 1280×800, 375×812  | NOT CAPTURED | —    | —              | Include a field validation state if safely reproducible. |
| SS-02       | Employer Job Management list                                         | `/employer.html`   | 1280×800, 375×812  | NOT CAPTURED | —    | —              | Check list and responsive overflow.                      |
| SS-03       | Employer Job Editor validation                                       | `/employer.html`   | 1280×800, 375×812  | NOT CAPTURED | —    | —              | No claim of API persistence.                             |
| SS-04       | Candidate list filters                                               | `/candidates.html` | 1280×800, 375×812  | NOT CAPTURED | —    | —              | Keep candidate contact fields out of capture.            |
| SS-05       | Candidate details                                                    | `/candidates.html` | 1280×800, 375×812  | NOT CAPTURED | —    | —              | Use synthetic fixture only; inspect for personal data.   |
| SS-06       | Admin Dashboard and section navigation                               | `/admin.html`      | 1280×800, 375×812  | NOT CAPTURED | —    | —              | Dashboard values are preview data.                       |
| SS-07       | Employer verification preview / reason validation                    | `/admin.html`      | 1280×800, 375×812  | NOT CAPTURED | —    | —              | Do not present as an API decision.                       |
| SS-08       | Job moderation and report details preview                            | `/admin.html`      | 1280×800, 375×812  | NOT CAPTURED | —    | —              | Do not expose real user content.                         |
| SS-09       | Protected layout loading / unauthenticated / forbidden / unavailable | restricted routes  | 1280×800, 375×812  | NOT CAPTURED | —    | —              | Capture only states actually reproduced.                 |

## Manual capture and review steps

1. Start the local stack using the documented development or Docker setup; use a disposable local environment.
2. Sign in through the supported local authentication flow. The frontend does not provide a login page. Use an Employer session for Employer routes and an Admin session for `/admin.html`.
3. Open each route, set the viewport listed above, and capture the actual rendered screen. Capture validation/error states only when they occur through real UI interaction.
4. Review each image at full resolution for clipping, horizontal overflow, unreadable text, unexpected loading/error state, real personal information, tokens, cookies, or secrets.
5. Save approved images using the evidence ID as a filename (for example `SS-01-employer-profile-desktop.png`), then update the manifest's status, path, browser/date, and observations.
6. Mark an item **CAPTURED AND REVIEWED** only after the image exists and a reviewer has inspected it. Record viewport and any limitations; never infer visual success from a successful build.

## Evidence interpretation

- Source review and automated tests do not prove the rendered layout at a viewport size.
- Protected-layout behavior depends on a valid local session and reachable auth API; do not fabricate 401/403/network states.
- Business actions in the documented Employer/Admin screens are largely mock/preview on the recorded base. Captures prove only what the UI displayed, not that a server mutation occurred.
