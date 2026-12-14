# Synthetic database seed profiles

The API seed supports three profiles. The default is `minimal`, which preserves the small legacy fixture set used by local development and Docker smoke CI. `demo` and `large` add synthetic records for fuller manual demonstrations and scale-oriented UI checks.

| Profile             | Admins | Students | Employers | Companies | Categories | Skills | Jobs | Applications | Interviews |
| ------------------- | -----: | -------: | --------: | --------: | ---------: | -----: | ---: | -----------: | ---------: |
| `minimal` (default) |      1 |        2 |         2 |         2 |          3 |     16 |    4 |            2 |          1 |
| `demo`              |      3 |      100 |        30 |        25 |         12 |    100 |  150 |          600 |        120 |
| `large`             |      5 |      500 |       100 |        80 |         20 |    200 |  500 |        3,000 |        500 |

These are profile targets, not guaranteed counts of newly inserted rows. Expanded seeding fills toward the configured targets and preserves existing records. The run summary reports additions for that invocation; the validation summary reports totals currently in the database, including records that were not created by the seed.

The demo profile's planned status distributions are:

| Resource           | Planned states                                                                                                    |
| ------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Jobs (150)         | 100 `PUBLISHED`, 15 `DRAFT`, 15 `PENDING_APPROVAL`, 15 `CLOSED`, 5 `REJECTED`                                     |
| Applications (600) | 150 `SUBMITTED`, 120 `REVIEWING`, 110 `SHORTLISTED`, 80 `INTERVIEW`, 40 `ACCEPTED`, 60 `REJECTED`, 40 `WITHDRAWN` |
| Interviews (120)   | Scheduled from `INTERVIEW` and `ACCEPTED` applications; statuses use the supported interview enum                 |

These are global targets used to fill the profile. Existing records contribute to current totals, and student/job ownership is distributed across eligible demo actors; the tables do not promise every state for one specific account.

## Selecting a profile

Run only against a local database or a disposable demo database you control. The normal seed is additive and defaults to `minimal`:

```bash
pnpm --filter api exec tsx prisma/seed.ts
```

To choose an expanded profile in Bash:

```bash
SEED_PROFILE=demo pnpm --filter api exec tsx prisma/seed.ts
```

PowerShell:

```powershell
$env:SEED_PROFILE = 'demo'
pnpm.cmd --filter api exec tsx prisma/seed.ts
Remove-Item Env:SEED_PROFILE
```

Use `large` in place of `demo` for the larger profile. Expanded profiles are refused when `NODE_ENV` or `APP_ENV` is `production`; the seed entry point refuses all profiles in production.

### Docker API image

The Docker API image includes the Prisma seed files. Run the seed through the API container only after confirming that the Compose project points to a disposable database and that a verified backup exists. For the existing local project:

```powershell
docker compose ps -a
docker compose exec -T -e NODE_ENV=development -e APP_ENV=development -e SEED_PROFILE=demo api pnpm exec tsx prisma/seed.ts
```

The explicit environment overrides are needed because the container normally runs as production. The guard still blocks a production `APP_ENV`/`NODE_ENV` in the seed process. Do not run this command against a shared database. Docker Engine availability and database safety must be verified by the operator; this repository change did not run Docker or execute a seed.

### PowerShell backup and verification

First inspect `docker compose ps -a` and confirm the target project/database with the owner. Store the dump outside the repository so it cannot be committed accidentally. This example creates a plain SQL dump from the default Compose database and checks that `pg_dump` succeeded and wrote a non-empty file:

```powershell
$backupPath = Join-Path $env:TEMP ("careermatch-before-seed-{0}.sql" -f (Get-Date -Format 'yyyyMMdd-HHmmss'))
$dockerPath = (Get-Command docker).Source
$dump = Start-Process -FilePath $dockerPath -ArgumentList @('compose', 'exec', '-T', 'postgres', 'pg_dump', '-U', 'careermatch', '-d', 'careermatch') -RedirectStandardOutput $backupPath -NoNewWindow -Wait -PassThru
if ($dump.ExitCode -ne 0) { throw "pg_dump failed with exit code $($dump.ExitCode)" }
if (!(Test-Path -LiteralPath $backupPath) -or (Get-Item -LiteralPath $backupPath).Length -eq 0) { throw 'Backup file is missing or empty.' }
if (!(Select-String -LiteralPath $backupPath -SimpleMatch 'PostgreSQL database dump complete' -Quiet)) { throw 'Backup completion marker was not found.' }
Get-FileHash -LiteralPath $backupPath -Algorithm SHA256
```

Keep the file and its SHA-256 output until post-seed checks finish. A dump marker and hash check file creation/integrity; a restore test is the stronger validation and must be done only in a separate disposable database. The example uses default database/user names; verify non-default Compose configuration without printing `.env` secrets.

## Data included

- Synthetic users and profiles span the supported Student, Employer, and Admin roles. Generated Student accounts include active, pending-verification, and suspended states; only active students receive expanded job, CV, match, and application workflow data.
- Companies include verified, pending, and rejected examples. Jobs use only schema-supported statuses and work modes. Applications use the backend's existing statuses and legal transition chains, with matching `ApplicationStatusHistory` entries.
- Interview rows cover supported interview statuses and scheduled times. Notifications, reports, and audit records are synthetic examples tied to existing users and resources; seed notifications do not imply email delivery or realtime fan-out.
- Generated CV files are synthetic PDFs stored through the existing private CV storage adapter. Do not treat them as real applicant documents.
- Generated match values and evidence are fixtures for development/demo presentation. They are not model output, a live ranking result, or a hiring recommendation.

Baseline demo accounts are listed at the end of this document; never reuse them outside a local/demo environment.

## Idempotency and preservation

Expanded records use deterministic IDs and stable fixture identities. Re-running the normal seed fills missing records without changing existing user roles, account status, passwords, profiles, company verification decisions, category descriptions, skill names, or student skill levels. If a deterministic email already belongs to a different role, the seed stops with an error rather than repurposing that account.

The seed wraps database writes in a transaction. Its optional `SEED_RESET=1` and `SEED_DISPOSABLE=1` flags trigger destructive cleanup of seed-related tables and user records. Use either flag only when the target database is known to be disposable. Never set them for shared, staging, production, or otherwise valuable data. Production is explicitly blocked.

## Validation summary

At the end of a successful run, the seed logs:

- Per-run insertion counts returned by the seed modules.
- Current totals and status distributions for users, companies, jobs, applications, interviews, notifications, reports, and related data.
- Integrity checks for demo application history presence, latest-history/status agreement, transition-chain consistency, chronological order, active Employer ownership of demo jobs, and interview records for `INTERVIEW`/`ACCEPTED` demo applications.

An empty integrity issue list is useful evidence for the inspected database state, but does not replace API integration or browser testing. Existing non-demo records affect database totals. Review the full report rather than interpreting totals as fixture-only counts.

To inspect aggregate workflow data with the default database credentials, run read-only queries:

```powershell
docker compose exec -T postgres psql -U careermatch -d careermatch -c 'SELECT status, COUNT(*) FROM "Application" GROUP BY status ORDER BY status;'
docker compose exec -T postgres psql -U careermatch -d careermatch -c 'SELECT status, COUNT(*) FROM "Job" GROUP BY status ORDER BY status;'
docker compose exec -T postgres psql -U careermatch -d careermatch -c 'SELECT status, COUNT(*) FROM "Interview" GROUP BY status ORDER BY status;'
```

These are database-wide totals, not fixture-only counts. Use the seed's JSON validation report and demo-prefixed job data to distinguish seed scenarios; do not infer new-row counts from total counts.

## Manual role and Kanban walkthrough

The base accounts are stable regression fixtures. Expanded account names follow `student003@careermatch.local`, `employer003@careermatch.local`, and `admin002@careermatch.local`; the generated accounts use the demo password from the account list below. Do not change or reset the passwords of existing accounts. Generated records are linked through actual Prisma foreign keys and company ownership.

1. Sign in as a Student and inspect the application tracking lanes for the supported `ApplicationStatus` values. Saved jobs are a separate collection and must not be mistaken for an application lane. Use search/filter/pagination controls and confirm empty results remain possible.
2. Open the application details and inspect the status timeline. The demo history uses legal backend transitions and actors; available Employer actions remain subject to the API's role and ownership rules.
3. Sign in as an Employer and inspect jobs belonging to that account's company, then open an applicant lane. Data is spread across active generated students and published generated jobs; a particular user's per-lane count is not guaranteed by profile totals.
4. Check the status distribution, page boundaries, details, interview navigation, and the supported keyboard alternative to drag-and-drop. Only use valid transitions; creating an interview is the supported transition from `SHORTLISTED` to `INTERVIEW`.
5. Sign in as Admin and review aggregate dashboard counts, synthetic reports, and audit examples. Notifications in the database do not prove delivery to an external email service.
6. Repeat a search/filter and verify that UI counts agree with the API response for that page/lane. The seed does not guarantee that every combination produces a non-empty filter result.

The walkthrough is a manual checklist, not evidence that browser E2E or a seeded database was run as part of this change.

## Checks

These checks do not execute the seed or connect to a database:

```bash
pnpm --filter api exec vitest run prisma/seed/config.spec.ts
pnpm --filter api typecheck
pnpm --filter api lint
pnpm --filter api build
pnpm --filter api prisma:validate
```

For a real seed verification, use a disposable database, select `demo` or `large`, inspect the validation summary, and run the seed a second time to verify zero duplicate additions. Do not use a shared database for this check.

## Demo accounts and limitations

The small baseline fixtures include `admin@careermatch.local`, `recruiter.techcorp@careermatch.local`, `talent.innovate@careermatch.local`, `student.alex@careermatch.local`, and `student.baole@careermatch.local`. Their demo password is `Password123!`; do not use these accounts outside local/demo environments. Existing account passwords are never reset by expanded seeding.

The seeded match evidence is synthetic and advisory. The AI service may use its configured mock provider in local demonstrations. No live model quality, external email delivery, or production data behavior is claimed.

For the end-user demo flow, see [the demo plan](demo-plan.md), [Student manual](student-user-manual.md), [Employer manual](employer-user-manual.md), and [Admin manual](admin-user-manual.md).
