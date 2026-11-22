# Student design decisions — CM-050

Revision: 2026-11-22. The reviewable prototype is [wireframes/index.html](wireframes/index.html); the [screen inventory](screen-inventory.md) and [navigation flow](navigation-flow.md) use the same ST identifiers.

1. **Use a repository-owned prototype.** A single offline HTML file makes the actual wireframes available to all five contributors without an unfilled external design link. It is intentionally low fidelity and independent of production API delivery.
2. **Keep the five Student destinations recognizable.** Dashboard, Profile, CV, Jobs and Applications/Notifications form the core information architecture. The expanded screen index in the design tool exposes every child screen for review; it does not prescribe a 20-item production menu.
3. **Adapt content before shrinking controls.** Desktop detail views separate primary content from match evidence. Mobile stacks them and retains 44 px controls, labels, readable text and visible focus.
4. **Require confirmation for consequential actions.** Apply, Withdraw and interview responses show the exact target and resulting action before confirmation. A pending request prevents duplicate submission; stale or uncertain outcomes require re-reading server state.
5. **Preserve ownership and privacy.** Profile/CV resources belong to the authenticated Student. Employer application details cannot use the latest unrelated CV as an attachment. No raw storage key, private path or unrestricted CV URL appears in the design.
6. **Make AI evidence optional and advisory.** Show score, matched/missing skills and provenance only when supplied. Unknown data is unavailable, never zero. Students confirm extracted skills; Employers control shortlist and final hiring outcomes.
7. **Specify states alongside happy paths.** Every screen can display loading, empty, failure, denial and success variants. A loading form cannot appear to be an empty saved record. A network failure cannot be reported as a completed mutation.
8. **Match implemented contracts honestly.** Registration uses email-link verification; job applications currently accept a job ID and optional cover letter without a bound CV field. Future profile/CV/notification screens remain requirements/designs until their APIs and frontend integration are delivered. Actual runtime validation supersedes illustrative input constraints in this prototype.

Verification: all ST-01–ST-20 screens were exercised in Chromium at 1440 px and 390 px across six states, with no JavaScript errors or document overflow. Application confirmation navigation and invalid upload feedback were exercised. See [wireframe evidence](wireframes/README.md).
