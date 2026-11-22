# CM-080 MVP Demo Walkthrough

**Target duration:** 10–15 minutes. **Mode:** local development preview. This walkthrough demonstrates the frontend that exists on snapshot `a5000ff`; it is not an end-to-end acceptance run and does not claim persistence of business actions.

## Before the demo

1. Start the local services using [development setup](../development.md) or [Docker setup](../docker.md).
2. Confirm the web app is available at `http://localhost:5173` and the API/auth service is reachable at the configured base URL.
3. Obtain a valid local session through the supported authentication flow. There is no login UI in this frontend. Employer routes require a verified `EMPLOYER` session; Admin requires `ADMIN`.
4. Use only synthetic fixtures and follow [sample data safety rules](./sample-data.md). The screenshot checklist is in [the capture manifest](./screenshots/README.md); current screenshots are not captured.
5. Explain at the outset that authentication/session verification uses the backend, while the business screens described below use independent local mock state on this base.

## Run of show

| Time        | Role / route                | Action and narration                                                                                                                                                         | Expected visible result                                                          | Data source / caveat                                                                                  |
| ----------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| 0:00–1:00   | Context                     | Explain the preview boundary, session requirement, and no-login-UI limitation.                                                                                               | Audience understands scope before seeing state changes.                          | Auth endpoints are real; domain screen fixtures are local.                                            |
| 1:00–3:00   | Employer `/employer.html`   | Open Company Profile. Show view/edit, try an invalid email or website, correct it, then save or cancel.                                                                      | Field validation appears; local form state reflects the chosen preview action.   | `mockEmployerData.ts`; no Company API persistence in this snapshot.                                   |
| 3:00–5:00   | Employer `/employer.html`   | Open Job Management; search/filter a visible job. Open/create the editor, attempt Draft with an empty title, then show the preview validation.                               | List responds to search/filter; editor displays validation and can be dismissed. | Job list/editor is preview state; no claim that Draft or Publish reached backend.                     |
| 5:00–7:30   | Employer `/candidates.html` | Search a visible candidate, filter by position/status, change sort or page, then open details. Point out profile sections and available local status/notes interactions.     | List, pagination and detail view respond to UI actions.                          | `mockCandidates.ts`; not applicant ranking, score evidence, interview scheduling, or hiring outcomes. |
| 7:30–8:00   | Transition                  | Return to Admin only if a separately authorized Admin session is available.                                                                                                  | Role boundary remains explicit.                                                  | Employer fixture mutations do not appear in Admin.                                                    |
| 8:00–10:00  | Admin `/admin.html`         | Navigate Dashboard → Users → Employers. Open an employer verification dialog, demonstrate invalid/short reason validation, then cancel or confirm a clearly labeled preview. | Section switches in place; dialog validation/preview notice appears.             | `mockAdminData.ts`; real Admin company endpoints are not wired to this screen here.                   |
| 10:00–12:00 | Admin `/admin.html`         | Open Job moderation. Search/filter, view details, and demonstrate a permitted preview action; show reason validation if requested.                                           | Local moderation state and notice update.                                        | Real moderation API exists in repository but is not called by this screen on this base.               |
| 12:00–13:30 | Admin `/admin.html`         | Open Reports. Search/filter/sort and inspect a report; optionally demonstrate local triage.                                                                                  | Report details/history or empty state appears based on fixtures.                 | No report/analytics API is integrated; Dashboard metrics are fixture-derived.                         |
| 13:30–15:00 | Wrap-up                     | Summarize integrated session verification versus mock business flows, list missing API/UI dependencies, and invite questions.                                                | No unsupported persistence or backend claims.                                    | See feature inventory in [demo plan](./demo-plan.md).                                                 |

The table is a sequence of independent workspace previews, **not one synchronized business transaction**. Use the route and labels that are actually visible; if an illustrative sample record is absent, select a visible fixture rather than changing application data during the demo.

## Optional validation/failure branch

- **Employer:** leave a required Company Profile field blank or enter malformed email/URL; correct it and show field-level feedback. In Job Editor, try saving Draft without a title and publishing with required fields incomplete.
- **Candidate:** apply a search/filter combination with no matching fixture to show the empty result state.
- **Admin:** submit a required-reason action with whitespace or fewer than 10 trimmed characters, then correct it; cancel another dialog to demonstrate no state change.
- **Session/API:** only demonstrate unauthenticated, forbidden, loading, or unavailable protected-layout screens if the corresponding state can be produced in the local environment. Do not fabricate a network/API failure or report it as tested.

## Unsupported / not part of this walkthrough

- Persistent Company Profile, Job, Candidate, User, Employer Verification, Job Moderation, or Report mutations from these preview screens.
- Applicant ranking/match score APIs, interview scheduling and hiring outcomes.
- Admin account action API, report API/analytics API, or Admin catalog screen.
- Cross-role synchronization, browser E2E verification, or captured screenshots unless separately performed and recorded.

## Demo operator checklist

- [ ] Confirm the route is reachable and the correct role session is available.
- [ ] State when displayed records/actions come from local preview fixtures.
- [ ] Use no production account or personal data.
- [ ] Avoid claiming API persistence for preview actions.
- [ ] Record any actual browser observations and screenshots in the manifest; leave them `NOT CAPTURED` until inspected.
- [ ] End with the dependencies and limitations above, not a claim that the full workflow is production-ready.
