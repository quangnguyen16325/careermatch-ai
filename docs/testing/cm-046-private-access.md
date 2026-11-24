# CM-046 — authentication and private-data access evidence

This adds end-to-end authorization evidence to the existing [RBAC matrix](rbac-access-control-matrix.md), [session tests](../sessions.md), [profile API](../student-profile-api.md) and [CV storage tests](../cv-storage-api.md). It does not replace those documents or claim a penetration test.

## Reproduce

Use an isolated Docker stack only. Build/migrate/start using `docker compose up -d --build --wait --wait-timeout 180`, then:

```bash
docker compose exec -T -e PRIVATE_ACCESS_TEST_DISPOSABLE=1 api node test/private-access.database.mjs
mkdir -p artifacts
docker compose cp api:/tmp/private-access-results.json artifacts/private-access-results.json
```

The regression creates synthetic accounts, real hashed passwords, real session records and signed JWTs. Requests go through the built HTTP API, real guards and PostgreSQL. CV requests also use the private filesystem. Test fixtures are removed in `finally`; do not execute against shared/staging/production data. The explicit environment flag is a confirmation, not an automatic database-isolation check.

CI runs the same command and uploads `private-access-evidence/private-access-results.json`. That artifact records UTC execution time, environment, named cases, expected/actual statuses and pass counts. It contains no tokens, passwords, account IDs, email addresses or document contents. A failing assertion fails the job; it must not be represented by an old successful artifact. CI's console identifies the failing case. Artifacts belong to their precise run/head; include the run URL when reporting results.

## Acceptance coverage

- Missing, malformed, expired, wrong-signature, wrong-issuer and wrong-audience JWTs: 401.
- A correctly signed token binding one account to another account's session: 401.
- Expired/revoked sessions and logout invalidate an otherwise signed access token immediately: 401.
- Employer/Admin cannot access Student-only profile/CV routes: 403.
- Forged stale role claims do not override the live database role; live role changes take effect without waiting for JWT expiry.
- Suspension and pending email verification take effect on existing sessions: 403 with the account-state code.
- Profile PATCH owner-ID injection: 400; guessed cross-account routes: 404. Query strings cannot change the authenticated owner. The other profile is checked unchanged in PostgreSQL.
- Anonymous/expired/wrong-role/cross-Student CV download and DELETE requests are denied. Unknown and foreign CVs use the same 404 code.
- Denied CV operations leave metadata, audit count and actual file bytes unchanged. A Student sees only their own CV list.
- Owner download and deletion succeed, then the deleted CV is no longer downloadable. Private Student responses use no-store; error envelopes omit sensitive field names and signing secrets.

This suite checks access decisions and persistence, not timing side-channel equivalence, storage-capacity limits, external SMTP, malware detection, production identity-provider integration or live AI quality. The real CV lifecycle regression separately covers file-format/size validation, cleanup failures and active-analysis conflicts.

## Execution record

Local execution on 2026-11-24 at 04:28:44 UTC passed all 37 cases on the isolated `careermatch-cm046` stack. The current PR records the exact CI run in its validation section. Treat successful execution evidence as valid for that revision only. Re-run after authorization/session/storage changes; a documentation checklist alone cannot establish continued correctness.
