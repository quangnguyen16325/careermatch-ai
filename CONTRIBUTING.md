# Contributing

## Workflow

1. Update your local `develop` branch.
2. Create a focused branch named `feat/<ticket>-description`, `fix/<ticket>-description`, or `docs/<ticket>-description`.
3. Keep commits small and use Conventional Commits, for example `feat(api): add job approval endpoint`.
4. Run `pnpm lint`, `pnpm typecheck`, and `pnpm test` before opening a pull request.
5. Request at least one review. Do not merge when CI is failing.

## Pull request checklist

- The change maps to an agreed MVP requirement.
- Authorization, validation, and error handling are implemented.
- Personal data and CV access are protected.
- Tests cover the main path and relevant failure paths.
- API or setup documentation is updated.
- AI output is structured, explainable, and advisory only.

## Docker validation modes

- Pull requests and pushes to `develop` run the fast Docker smoke: cached image builds, stack health and migrations, database authorization/storage regressions, and three real browser journeys tagged `@smoke` (public entry points, role-aware sign-in/sign-out, and Student application/withdrawal).
- The complete regression suite runs daily at **02:17 Vietnam time** (19:17 UTC), on pushes to `main`, and through **Actions → Docker smoke → Run workflow** with `full` enabled. It retains all browser tests, cross-replica realtime delivery, repeated startup, local-domain checks and NFR evidence.
- For a full run from the CLI: `gh workflow run docker-smoke.yml --ref develop -F full=true`. Use `-F full=false` for a manual fast run.
- Markdown-only changes skip this Docker workflow. Node and AI CI still run normally. New PR/push smoke runs cancel obsolete runs for the same event and branch; scheduled/manual full runs have separate concurrency groups.
- Smoke checks are separate from the EC2 deployment workflow. A smoke run builds and tests a disposable CI stack; it does not deploy to the server.
- Keep the browser tests serial: some cases share synthetic accounts and are not safe to parallelize without isolated fixtures. Add `@smoke` only to short, deterministic journeys that exercise the built frontend and live backend.

## Status transitions

Application status changes must follow the domain flow and create status history plus a notification event where applicable. Avoid directly updating status from controllers.
