# CM-047 local demo with custom domains

Scope decision, 2026-11-24: the team will demonstrate locally using custom hostnames. Public staging, public DNS and public TLS issuance are no longer prerequisites for this demo. This configuration serves HTTP on loopback; it does not imply internet hosting.

## Start on Linux

From the repository root:

```bash
scripts/demo/init.sh
sudo bash scripts/demo/hosts.sh
scripts/demo/compose.sh up -d --build --wait --wait-timeout 180
```

`init.sh` creates `.env.demo` once with mode 0600 and independent random database/JWT secrets. Re-running it preserves the existing file and data. The file is ignored by Git; `.env.demo.example` contains no credentials. Do not delete/regenerate the database password after initializing an existing PostgreSQL volume.

`hosts.sh` adds only missing mappings for `careermatch.test`, `mail.careermatch.test` and `ai.careermatch.test` to 127.0.0.1. It preserves other entries, refuses conflicting mappings and needs administrative access. Run this command on the **computer running the browser**. If your development agent cannot obtain admin privileges, run it manually in your terminal. Do not give the agent a sudo password. Alternatively append this line through your OS's authorized hosts-file editor:

```text
127.0.0.1 careermatch.test mail.careermatch.test ai.careermatch.test
```

Windows browser: edit `C:\Windows\System32\drivers\etc\hosts` as Administrator. macOS/Linux browser: `/etc/hosts`. Restart the browser if it cached a failed DNS result. `.test` names are intended for the local mapping; no domain purchase or external DNS service is required.

## URLs

- App: `http://careermatch.test:8088/`.
- Student/Employer/Admin sign-in: `http://careermatch.test:8088/sign-in.html`.
- Swagger API: `http://careermatch.test:8088/docs`.
- Mailpit: `http://mail.careermatch.test:8088/`.
- AI Swagger: `http://ai.careermatch.test:8088/docs`.

The default port is 8088 because this machine already has a service on port 80. The existing service is not stopped or changed. If port 80 becomes available and the team wants URLs without a port, set `DEMO_HTTP_PORT=80` in `.env.demo` and run the same Compose up command. Origin/recovery URLs update with the port. Use `python3 scripts/demo/smoke.py --port 80` for that configuration. Do not run the public staging override and demo override together.

## Synthetic data and three-role demo

This uses a separate `careermatch-local-demo` Compose project/volumes and dedicated backend ports, preserving the ordinary development stack. Seed only this explicitly isolated local demo instance:

```bash
scripts/demo/compose.sh exec -T -e NODE_ENV=development -e APP_ENV=development api pnpm exec tsx prisma/seed.ts
```

Use the [synthetic demo identities/password](sample-data.md) and [three-role checklist](final-three-role-checklist.md). The sign-in UI now supports Student, Employer and Admin. Student profile/CV/analysis and public job discovery use the integrated UI in [the Student manual](student-user-manual.md); Student applications and the other unfinished flows still use their APIs. The configured localhost web port is also an exact local-demo session alias; the domain remains the email-link destination. The seed is repeatable via upserts; do not use reset flags or real CVs. Previously modified recruitment states may remain after a demo.

Nginx routes by Host to the app, Mailpit or AI. App/API/Swagger/Socket.IO share the app origin. Unknown hosts return 404. The edge binds to 127.0.0.1 only; this setup is for a browser on the same machine, not LAN/phone access. Browser cookies are host-only and HttpOnly. HTTP requires `AUTH_COOKIE_SECURE=false`, explicitly limited to the demo override. Recovery HTTP links for `careermatch.test` require both `AUTH_LOCAL_DEMO=true` and local Mailpit mode; other HTTP origins/external SMTP remain rejected.

## Verification

```bash
python3 scripts/demo/smoke.py
```

This read-only check connects to loopback with explicit Host headers, so it can verify routing even before hosts-file setup. It checks app/sign-in/Swagger, health, anonymous private-CV rejection, Mailpit, AI docs and unknown hosts. A successful Host-header smoke does not establish that OS DNS mapping has been installed.

For an isolated synthetic demo/test database only, install the supported Playwright Chromium version and run:

```bash
pnpm --filter web exec playwright install chromium
DEMO_TEST_DISPOSABLE=1 pnpm --filter web exec node e2e/local-domain.smoke.mjs
```

Use `DEMO_HTTP_PORT=<port>` if changed. An existing compatible Chromium can be supplied explicitly via `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/absolute/path/to/chromium`. The test runs headlessly with its own hostname resolver rules and does **not** edit `/etc/hosts` or your browser profile. It verifies real form login/redirect, host-only HttpOnly cookie, refresh/logout, authenticated WebSocket, Student private-CV byte round-trip and deletion, Mailpit reset-link origin and AI docs. It sends one synthetic recovery email and cleans the test CV. Screenshot: `apps/web/test-results/local-domain-employer.png` (synthetic account, no token). Docker CI also runs this test and uploads `local-domain-demo-proof`.

Local verification on 2026-11-24: all nine Host-routing checks passed; the browser sequence passed; API unit tests passed 400 cases. API image build and demo health checks passed. The agent environment could not modify the machine's hosts file because administrative elevation is disabled; the browser test's explicit resolver confirmed the names independently. User hosts setup remains a one-time machine action.

## Backup, restart and recovery

```bash
scripts/demo/backup.sh /absolute/private/backup-directory
scripts/demo/compose.sh up -d --wait --wait-timeout 180
python3 scripts/demo/smoke.py
```

The wrapper uses the same paired maintenance backup implementation as [the operations runbook](../staging-operations.md), with the demo Compose file/env. It stops the API during database/CV snapshots and restarts it through an EXIT trap; do not use it with external writers/replicas. Keep `.env.demo` securely alongside the backup's recovery records, outside Git; archives contain private data if you add any. A COMPLETE marker and matching SHA256SUMS are required.

Local drill on 2026-11-24 created a paired demo backup, verified checksums, restored the synthetic-user database into separate `cm047_restore_drill`, confirmed records and archive readability, then dropped only that drill database. Host-routing checks passed after the backup restart. Prior CM-046 recovery evidence also matched a synthetic CV's restored metadata and archive bytes. This does not claim a destructive restore into the live demo volumes.

For restore, use an isolated recovery project with empty database/CV volumes, the backed-up secrets and the recorded application revision. Follow the paired restore instructions in the runbook, then check owner CV bytes/auth and role workflows before using it for the presentation. Rollback to a prior reviewed revision only if its code is compatible with the current schema; otherwise validate a paired restore in isolation before replacing data. Never run `migrate reset` or `down -v` to recover useful demo data.

Stop without deleting data: `scripts/demo/compose.sh down`. Start later with the same env and up command. Hosts mappings may remain for the next demo; remove only the dedicated CareerMatch line manually if no longer needed. Test artifacts and backup archives are not deliverable code.
