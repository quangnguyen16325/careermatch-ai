# CM-047 staging preparation and recovery runbook

**Scope update 2026-11-24:** the project owner selected [local-only custom-domain demonstration](demo/local-domain-demo.md). This document is retained as optional public-staging preparation; its public-deployment steps are no longer required by the revised CM-047.

Original preparation status on 2026-11-24: **configuration prepared; no staging server/domain has been supplied and no public deployment has been performed**. This public-staging preparation alone does not establish deployment or prove HTTPS, offsite backup, external email or recovery on a real host.

## Host and secrets

Use a dedicated Linux host with Docker Compose v2, enough disk for database/CV backups, and public DNS pointing to it. Permit inbound TCP 80/443 for Caddy; keep PostgreSQL, Redis, API, web and Mailpit host ports on loopback as defined by the base Compose file. Restrict SSH with the host firewall. Never expose the Docker socket.

Copy `.env.staging.example` to `.env.staging`, set mode 0600, and fill the domain/contact email. Generate an independent database password and independent access/refresh signing keys with `openssl rand -hex 32` for each value. Do not reuse local-demo secrets. Keep these secrets outside Git and back them up through the team's approved secret store. Changing PostgreSQL's environment password does not rotate an existing database credential; use a new volume for initial staging or rotate the database role explicitly.

`docker-compose.staging.yml` requires explicit database/signing secrets and enables secure auth cookies, HTTPS WEB_ORIGIN and HTTPS recovery links. Caddy provisions HTTPS and renews certificates using `caddy_data`; preserve its volumes. The image tag is a floating major version for initial preparation; record/pin tested image digests before a formal release. No real SMTP provider is configured: Mailpit remains the local sink and is reachable only through localhost/SSH forwarding.

## Deploy and verify (on the future staging host)

1. Checkout the reviewed release revision; save `git rev-parse HEAD` with the deployment record. Ensure `.env.staging` has unique secrets and the real domain. Run `scripts/staging/compose.sh config --quiet` (do not publish a full rendered config, which contains secrets).
2. Run `scripts/staging/compose.sh up -d --build --wait --wait-timeout 180`. The one-shot migration service applies pending migrations before API startup. Review `scripts/staging/compose.sh ps` and migration status. Take a paired backup before applying migrations to existing data.
3. Verify DNS/TLS and run `python3 scripts/staging/smoke.py https://YOUR_DOMAIN`. It checks certificate-validated HTTPS, role-page reachability, health and unauthenticated private-route rejection. It is read-only and does not prove authenticated workflows.
4. Use synthetic accounts on a separate, non-production demo database. Do not enable reset/seed overrides on shared data. Verify sign-in, Secure/HttpOnly refresh cookies, same-origin refresh/logout, role denial, private CV upload/download/delete, job moderation, applications/interviews and realtime delivery. Check recovery mail in the sink or separately verify an approved external SMTP configuration.
5. Record exact revision/image digests, UTC time, smoke output, authorized functional results, migration status, limitations and operator. Remove tokens/cookies/private CV details from screenshots/logs. Check restart and backup/restore before declaring CM-047 Done.

## Paired maintenance backup

`scripts/staging/backup.sh /ABSOLUTE/PRIVATE/BACKUP/ROOT` stops the running API, takes `pg_dump -Fc` and a tar snapshot of the private CV volume, records images/revision/checksums, then restarts the API via an EXIT trap. It creates private backup paths with umask 077 and a COMPLETE marker only after success. Only use it for a single staging stack with **no external writers/workers/API replicas**. Stop all writers first if the deployment topology changes. Clients see maintenance errors while the API is stopped. This is not a zero-downtime or point-in-time backup.

Verify the COMPLETE marker and `sha256sum -c SHA256SUMS` inside the backup directory. An incomplete directory is not a valid recovery package. Backups contain personal data: encrypt and transfer off-host with restricted access, define retention and test retrieval. Do not commit backup archives. Redis/outbox delivery state is not a substitute for PostgreSQL/CV backup. Database metadata and file bytes must be restored together; copying just one is insufficient.

## Restore drill (isolated stack first)

Use a new Compose project/ports and empty PostgreSQL/CV volumes on an isolated host. Verify checksums and restore only archives created by trusted operators; tar archives must not come from users. Keep API/workers stopped during restore. Start PostgreSQL, create the empty database with its expected owner and extensions, then stream `database.dump` to `pg_restore --no-owner --no-acl --exit-on-error -U <role> -d <empty_database>` inside PostgreSQL. Extract `cvs.tar` into the empty private CV volume as the API user, preserving readable private permissions. Never extract into an existing nonempty storage volume without a reviewed reconciliation plan.

Use the revision/image recorded in the backup, run `prisma migrate status`, start API/web and repeat health, sign-in, owner CV byte-hash/download, foreign-user denial and workflow checks. Inspect tombstones and orphan files before allowing traffic. Record recovery duration and comparison results. Delete only the disposable drill resources after retaining the redacted drill log. Never run the automated disposable-data regressions against real staging users.

## Rollback

Before migration/deploy, retain the old reviewed image/revision and a complete paired backup. Stop writers if the release fails. If schema/data are backward compatible, roll back application images and verify migrations plus smoke/authorization; do not assume arbitrary migrations are reversible. If compatibility is uncertain, restore the paired snapshot into an isolated recovery stack, verify it, then cut traffic over deliberately. Do not run `migrate reset` or `down -v` on staging. Document data loss since the backup and obtain the team's recovery decision before replacing live data.

## Prepared checks versus pending evidence

Locally checked: Compose override interpolation/validation using non-secret fixtures, shell syntax, smoke CLI validation, and a paired backup/isolated PostgreSQL restore drill on the disposable local stack (execution specifics are recorded in the PR). Still pending: real DNS/TLS issuance, remote secret provisioning, external connectivity/SMTP, offsite retrieval, staging restart/restore and public functional smoke. These remain prerequisites only if the team later chooses public staging. CM-047 completion follows its revised local-demo acceptance criteria.

Local drill record: 2026-11-24, disposable `careermatch-cm046` stack. Both paired backups completed, checksum verification passed, and the second dump restored with `pg_restore --exit-on-error` into the separate `cm046_restore_drill` database. The restored CV metadata matched the synthetic fixture; archived CV bytes matched SHA-256 `feaf380955aea99e269ad9a553108e7b63c18ffee30bd63a55b16278e5097ed3`. The restored database and source fixture were removed after verification. This exercised dump restore plus archive-byte verification, not a full isolated-volume/application cutover or public staging recovery.
