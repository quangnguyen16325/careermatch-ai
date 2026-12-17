# Startup Hub runtime verification

The CV list endpoint `GET /api/v1/students/me/cvs` returns an `items` array. Startup Hub reads this response for the optional CV attachment; a failed or invalid response offers a retry and still allows an application without a CV.

Invitations and applications create notifications and outbox records in the same transaction. The outbox stores the notification ID in `payload.id`; `NotificationOutbox` has no `notificationId` column. An error in this transaction must not be reported as a successful invitation.

## Browser tests

`e2e/startup-hub.e2e.ts` intercepts API traffic to exercise the modal, error states, invitations and responsive layout. It does not verify the database.

`e2e/startup-hub-live.e2e.ts` creates and closes test projects and changes test account availability. Run it only against a separate disposable stack with the minimal seed; it must never target production or shared data. The Playwright configuration also restricts the base URL to localhost.

PowerShell example, from `apps/web` after starting an isolated stack on port 45173:

```powershell
$env:E2E_DISPOSABLE = '1'
$env:E2E_STARTUP_LIVE = '1'
$env:E2E_BASE_URL = 'http://localhost:45173'
npm.cmd exec -- playwright test e2e/startup-hub-live.e2e.ts
```

The live test requires the seeded Alex and Bao student accounts and Alex's seeded CV. It exercises join requests, decisions and invitations. Verify deployment and production logs separately; a local pass does not identify the version running in production.
