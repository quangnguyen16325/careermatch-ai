# Student and Career Profile API — CM-044

Implemented for ACTIVE STUDENT accounts. These endpoints resolve ownership only from the authenticated session. They accept no `userId` or `studentId`; Admin and Employer cannot use these self-service routes. Backend authorization is independent of frontend navigation.

## Routes

- `GET /api/v1/students/me/profile`: owned profile, or `404 RESOURCE_NOT_FOUND`.
- `POST /api/v1/students/me/profile`: create a missing profile; required fullName and optional career fields below. Returns 201; an existing profile produces `409 PROFILE_ALREADY_EXISTS`. Normal registration already creates the initial profile, so most clients should GET then PATCH.
- `PATCH /api/v1/students/me/profile`: edit only supplied fields, with required `expectedVersion` from the last GET. Returns the updated profile.
- `PUT /api/v1/students/me/skills`: replace the complete confirmed skill selection atomically, with required `expectedVersion`. Returns the updated profile. An empty selection explicitly clears skills.

Responses contain `id`, editable profile fields, `education`, `experience`, `projects`, `skills`, `version`, `createdAt` and `updatedAt`. They omit the account owner ID, account/session relations, password hashes, CV records and storage keys. Responses use `Cache-Control: no-store`.

## Fields and validation

- `fullName`: trimmed, required on create, 1–120 characters; cannot be blank or null.
- `headline`, `location`: optional, nullable, maximum 160 characters.
- `biography`: optional, nullable, maximum 5,000 characters.
- `careerGoal`: optional, nullable, maximum 2,000 characters.
- `graduationYear`: optional, nullable, integer 1900–2100. Numeric strings are rejected.
- `education`, `experience`, `projects`: optional arrays, at most 20 entries each; null is rejected. On PATCH, omit a section to preserve it, or supply `[]` to clear it. Supplied arrays replace that section as a whole.
- `expectedVersion`: integer 0–2,147,483,646; supplied only for PATCH/skill replacement. An empty profile PATCH is rejected.

Education entries have required `institution` and `qualification` (trimmed, 1–200), required `startDate` (`YYYY-MM-DD`), optional nullable `endDate`, `fieldOfStudy` (maximum 200) and `description` (maximum 2,000). Experience entries have required `employer`, `title` (1–200), `startDate`, optional nullable `endDate` and `description` (maximum 2,000). Dates must be valid calendar dates; an end date cannot precede its start. Null/omitted endDate represents an ongoing entry.

Projects have required `name` (1–200) and `description` (1–2,000), plus optional nullable `url` (maximum 2,048). URLs must be HTTP/HTTPS with an explicit protocol and no embedded credentials. No arbitrary HTML rendering or fetching of project URLs is performed by this API.

Unknown fields are rejected at both the top level and in nested entries. Role, ownership, timestamps, version, skill source and internal IDs cannot be modified through the profile body. Invalid input produces `400 VALIDATION_ERROR` with validation details; missing/invalid sessions produce 401 and wrong roles 403. Errors include a generated requestId and X-Request-Id header without exposing internal errors or profile contents.

## Skill selection

Use the already implemented public catalog `GET /api/v1/skills?search=TypeScript&limit=20` (limit at most 100), not the earlier proposed `q/page/pageSize` endpoint. Each selected item is `{ "skillId": "<uuid>", "level": null }` or a level integer 1–5. The source is server-set `MANUAL`; clients cannot supply it. Duplicate UUIDs, including different letter casing, unknown/deleted skills and more than 100 selections are rejected.

The response flattens catalog records to `{ "skillId", "name", "level", "source" }`, ordered by skill name then skillId. Skill replacement and its audit entry are one database transaction. Invalid selections preserve the previous list and version. AI-extracted skills remain separate suggestions; an analysis does not overwrite this list. PUT is an explicit replacement of the Student's confirmed selection.

## Concurrent edits

A profile starts at version 0. Every successful PATCH or skill replacement increments the same version. The version comparison and row update occur inside the transaction before writing nested sections/skills and audit. Thus a profile save and skill save from the same old version cannot both overwrite each other.

A stale request returns `409 PROFILE_VERSION_CONFLICT` and makes no partial change. The client should retain unsaved input, GET the latest profile and let the Student review/reconcile edits. It must not automatically retry using the new version. The server never derives expectedVersion from a submitted owner identifier.

Example:

```json
{
  "expectedVersion": 0,
  "careerGoal": "Build reliable APIs",
  "education": [{
    "institution": "Example University",
    "qualification": "Bachelor",
    "fieldOfStudy": "Computer Science",
    "startDate": "2024-09-01",
    "endDate": null
  }],
  "experience": [],
  "projects": [{
    "name": "Career API",
    "description": "A student API project",
    "url": "https://example.com/project"
  }]
}
```

After receiving the new version, a separate skill replacement uses it:

```json
{
  "expectedVersion": 1,
  "skills": [{ "skillId": "10000000-0000-4000-8000-000000000001", "level": 3 }]
}
```

Use a real UUID from the catalog; the example ID is illustrative.

## Storage, migration and privacy

The additive migration gives existing profiles empty JSON arrays and version 0. Structured collections are bounded validated JSONB because the current product edits/reads each as an owned profile section; there is no cross-profile education/project search or child-item CRUD contract. Profile versioning protects whole-section replacement. PostgreSQL checks enforce array storage and nonnegative versions. Certificates are outside this task's editable fields.

Every create/update/skill replacement records the actor, entity and changed field names or selection count, without duplicating biography, employment details or other profile text in audit metadata. The existing Employer application detail exposes the applicant's current authorized career profile; this is not an immutable application snapshot. CM-045 remains responsible for secure CV upload/download/deletion and separate attachment consent; this task exposes no file endpoint or CV storage key.

## Verification

HTTP tests use Nest guards and ValidationPipe with a mocked service to cover anonymous, expired, suspended and wrong-role access, session-derived ownership, nested validation, injection, array bounds, dates/URLs and skill constraints.

The real-database regression uses the built running API, real sessions and an isolated PostgreSQL database. It covers initial profile defaults, missing-profile creation, duplicate creation, full-section persistence/reload, private field omission, role/ownership isolation, unknown/duplicate skills with rollback, audit atomicity, one-winner concurrent saves and conflicts between profile/skill updates. Docker CI runs:

```bash
docker compose exec -T -e STUDENT_PROFILE_TEST_DISPOSABLE=1 api node test/student-profile.database.mjs
```

Only run this script in an isolated local/CI database. It creates synthetic accounts/skills, cleans them up, and never requires resetting shared data. The existing Employer/Admin browser suite remains a regression check. This delivery is the backend dependency for Student profile/skill screens; it does not claim those screens or CV storage are complete.
