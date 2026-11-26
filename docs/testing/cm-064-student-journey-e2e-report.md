# CM-064 Student Journey E2E Verification

## Integrated verification

The Docker smoke workflow for [PR #211](https://github.com/quangnguyen16325/careermatch-ai/pull/211/checks) runs the production frontend against disposable services. Its recruitment test opens the Student timeline, verifies the earlier transitions, and accepts and declines interview invitations through the Student UI. The browser suite also covers profile and CV persistence, job recommendations, apply/withdraw, notification pagination, mobile layout and failure states. Recommendation tests use fixtures. Live AI quality is evaluated separately.

## Original CM-064 branch results

**Partial / blocked.** The disposable Playwright environment is operational, the CM-064 recruitment workflow passes, and the existing journey stages are covered across the E2E suite. The original test-only branch does not contain CM-062's Student application tracking page, so its UI cannot be exercised here.

## Environment

- Node.js `v24.15.0` (satisfies `>=24.15.0`)
- pnpm `11.25.0`
- Docker `29.4.1`
- Playwright `1.65.1`
- Disposable Compose services (web, API, Postgres, Redis, AI, Mailpit): healthy
- No dependency installation or package changes were needed.

## Changes and Coverage

`apps/web/e2e/workflows.e2e.ts` now verifies that:

- The Student can retrieve application history in chronological order through the existing application detail API.
- A different Student is denied access to that application.
- A Student can accept an invitation and decline another proposed invitation.
- A different Student cannot decline it, and a duplicate decline is rejected.
- The employer's outcome remains visible after reload.

Existing E2Es cover profile editing/persistence, CV upload and analysis, recommendation states, application submission, and interview scheduling. Recommendation results are stubbed in the recommendations tests; the real hiring workflow is exercised separately.

## Commands and Results

Commands were run in PowerShell with:

```powershell
$env:E2E_DISPOSABLE='1'
$env:E2E_BASE_URL='http://localhost:5173'
$env:E2E_ANALYSIS_WORKER_ENABLED='1'
$env:PLAYWRIGHT_CHROMIUM_EXECUTABLE='C:\Program Files\Google\Chrome\Application\chrome.exe'
```

| Command | Result |
|---|---|
| `pnpm --filter web exec playwright test` (before the CM-064 test change) | **48 passed**, 2.0m |
| `pnpm --filter web exec playwright test e2e/workflows.e2e.ts` (after the change) | **5 passed**, 21.9s |
| `pnpm --filter web exec playwright test` (after the change) | **47 passed, 1 failed**, 3.8m |
| `pnpm --filter web exec playwright test e2e/student-auth-integration.e2e.ts --grep "dedicated Student registration creates and verifies"` | **1 passed**, 5.2s |
| Same focused Student registration test with `--repeat-each=3` | **2 passed, 1 failed** |
| `pnpm --filter web typecheck` | **Passed** |

The full-suite failure is the existing Student registration test timing out while waiting for the logout response. Its trace shows `POST /api/v1/auth/logout` ending with `net::ERR_ABORTED`; the same test passed individually and failed once in three repeats. At the time this was an intermittent authentication/navigation issue, not a Playwright dependency or Docker availability failure. Workers were not changed and assertions were not weakened.

## Original branch limitation

`apps/web/src/features/student/applications/StudentApplicationsPage.tsx` is absent from `feature/CM-064-complete-student-journey`; the implementation is only present on the separate CM-062 branch. The original test-only branch therefore cannot verify status-history display or invitation response interactions through that Student UI. Merge or otherwise include CM-062 before adding those UI-level assertions. No CM-062 implementation was copied or recreated as part of this test-only task.
