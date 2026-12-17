# CareerMatch AI

CareerMatch AI is an AI-assisted career and recruitment platform for students, employers, and administrators. The system analyses career profiles and job requirements, explains match scores and skill gaps, and leaves every hiring decision to people.

This repository is the shared starter codebase derived from the project charter. It focuses first on the mandatory MVP:

`Authentication -> Student profile -> CV upload -> AI analysis -> Skill extraction -> Job posting -> Admin approval -> Matching -> Recommendation -> Application -> Shortlist -> Interview -> Notification`

## Architecture

```text
apps/web          React + TypeScript + Tailwind CSS
apps/api          NestJS REST API + Prisma
services/ai       FastAPI AI boundary
PostgreSQL        Primary data store with pgvector
Redis             Cache, queues, and realtime coordination
```

The API is the system of record. The AI service returns structured analysis and recommendations; it must never accept or reject an applicant automatically.

## Prerequisites

- Node.js 24 LTS
- pnpm 11+
- Python 3.12+
- Docker with Docker Compose

## First run

To run the complete local stack with Docker only, see [Docker setup](docs/docker.md):

```bash
cp .env.example .env
docker compose up -d --build --wait --wait-timeout 180
```

Frontend is available at http://localhost:5173. PostgreSQL, Redis, migration, API,
and mock AI start in dependency order. The migration container exits successfully;
the other services remain running. The host-development workflow below is an
alternative when you need hot reload.

```bash
cp .env.example .env
pnpm install
pnpm infra:up
pnpm db:generate
pnpm db:migrate
pnpm dev
```

Run the AI service in a second terminal:

```bash
cd services/ai
python -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn app.main:app --reload --port 8001
```

Local endpoints:

- Web: http://localhost:5173
- API: http://localhost:3000/api/v1
- Swagger: http://localhost:3000/docs
- AI service: http://localhost:8001/docs
- Local email inbox (full Docker stack): http://localhost:8025

## Commands

```bash
pnpm dev              # run web and API together
pnpm build            # build all Node workspaces
pnpm lint             # lint all Node workspaces
pnpm test             # run Node and Python tests
pnpm typecheck        # TypeScript checks
pnpm infra:up         # start PostgreSQL and Redis
pnpm infra:down       # stop local infrastructure
pnpm db:validate      # validate Prisma schema
pnpm db:seed          # idempotent database seed (preserves existing data)
# To perform a clean reset & re-seed on a disposable database:
# SEED_RESET=1 pnpm db:seed
```

Seed profiles (`minimal`, `demo`, and `large`), synthetic data boundaries, idempotency, and validation output are documented in [Synthetic database seed profiles](docs/demo/sample-data.md). Expanded profiles must only run against a local or disposable database.

## Repository conventions

- Branch from `develop` using `feat/<ticket>-short-name`, `fix/<ticket>-short-name`, or `docs/<ticket>-short-name`.
- Never commit `.env`, CV files, secrets, generated output, or local databases.
- Keep controllers thin; business rules belong in services/use cases.
- Validate all external input and return structured errors.
- Protect CVs and applicant data with role and ownership checks.
- Add tests and documentation as part of the feature Definition of Done.

See [docs/architecture.md](docs/architecture.md), [docs/development.md](docs/development.md), and [CONTRIBUTING.md](CONTRIBUTING.md) before implementing a module.

## Project documentation and task traceability

The current integrated Employer/Admin workflow, preview boundaries and repeatable demo are documented in the [role manuals and demo plan](docs/demo/demo-plan.md). See [verified browser/database checks](docs/qa/cm-079-test-execution-report.md), [actual screenshots](docs/demo/screenshots/README.md), and the [Student wireframe prototype](docs/student/wireframes/README.md).

See [Student and Career Profile APIs](docs/student-profile-api.md) for owned profile/skill editing, structured career sections and concurrent-save handling.

See [notification inbox and committed realtime delivery](docs/notifications.md) for CM-092/CM-093 APIs, migration, Socket.IO ownership and two-replica regressions.

See [recruitment API delivery](docs/recruitment-api.md) for company/job/catalog,
public search and saved-job APIs, lifecycle regression checks and seed limits.

For parallel frontend/backend development, start with the
[API integration contract](docs/api-contracts.md). Proposed endpoints are explicitly
marked and must not be confused with the routes currently exposed in Swagger.
Backend feature modules should follow the [authorization guide](docs/authorization.md)
for shared authentication, role policies, and private student resource ownership.
See [email verification and password recovery](docs/account-recovery.md) for the
registration → verification → login flow and local Mailpit setup.

Read [the project baseline](docs/project-baseline.md) before starting a documentation
task. It links the team's existing Charter, WBS, reports, and risk register so that
completed analysis is reviewed and reused. The [WBS-to-Issue mapping](docs/wbs-issue-map.json)
covers all 28 source work packages and 112 tracked Issues. See the
[evidence reconciliation log](docs/evidence-reconciliation.md) for report claims
that still require verification against actual project records.

- [Private CV upload/download/deletion API (CM-045)](docs/cv-storage-api.md)

- [Final report evidence index](docs/demo/report-evidence-index.md) and [three-role demo checklist](docs/demo/final-three-role-checklist.md)
- [Staging preparation and recovery](docs/staging-operations.md) (public deployment pending)

### Local demo with custom domains

```bash
scripts/demo/init.sh
sudo bash scripts/demo/hosts.sh
scripts/demo/compose.sh up -d --build --wait --wait-timeout 180
```

Open `http://careermatch.test:8088`. See [domain setup, synthetic data, verification and recovery](docs/demo/local-domain-demo.md). Hosts-file setup is a one-time action on the browser machine; this is a local-only demo.

- [Measurable non-functional requirements and required real-AI evaluation](docs/requirements/non-functional-requirements.md)

- [Real Gemini provider setup and bounded failure handling](docs/ai-provider-integration.md) (live verification requires a private API key)

- [Owned durable CV analysis pipeline and Swagger demo](docs/cv-analysis-pipeline.md)

Student web flows: [onboarding, profile, CV analysis and job discovery](docs/demo/student-user-manual.md).

Public homepage: [3D product story, motion preferences and preview checks](docs/demo/immersive-product-homepage.md).
