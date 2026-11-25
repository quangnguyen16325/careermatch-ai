# Student skill editor and profile summary

The Student profile page combines the existing profile form with a saved-data summary and a confirmed skill editor. The summary is derived from the Student profile API response and omits empty profile sections. Skills returned by that profile endpoint are confirmed profile skills; CV analysis suggestions come from a separate analysis response and never enter this list automatically.

## APIs

- `GET /api/v1/students/me/profile` loads the profile and its shared version. A 404 is treated as a profile setup state.
- `GET /api/v1/skills?search=<term>&limit=20` searches the catalog. The UI trims the search and waits 300 ms after typing. Results from an older query are ignored.
- `PUT /api/v1/students/me/skills` replaces the full confirmed list with `{ expectedVersion, skills: [{ skillId, level }] }`. The shared API client obtains the authenticated session and normalizes errors.

The editor keeps saved skills and a local draft separately. Add, remove, level changes and cancel are local operations. Save sends the entire draft; success replaces both snapshots and the parent profile with the backend response, including its new version. Level is `null` or an integer from 1 through 5. Catalog IDs are compared case-insensitively, duplicates are rejected, and the selection is limited to 100.

## Version conflicts

Profile field edits and skill edits use the same server version. If a skill save returns `409 PROFILE_VERSION_CONFLICT`, the editor keeps its draft and does not retry. It loads the latest profile for comparison, shows its confirmed skills, and requires the Student to explicitly continue with the draft or discard it. Continuing uses the latest version held by the parent profile; a subsequent concurrent update can still conflict and will follow the same review flow.

API contract details and backend validation are documented in [Student and Career Profile API](../student-profile-api.md).
