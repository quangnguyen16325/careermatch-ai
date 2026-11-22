# CM-080 Demo Sample Data

Use these invented values only as a narration aid for a local MVP demonstration. They are **not seeded into the application**, are not guaranteed to match current fixtures, and must not be described as records loaded from an API. The Employer and Admin workspaces initialize independent fixture sets; changes do not synchronize between them.

## Synthetic scenario

| Record                 | Illustrative value                 | Safe demonstration use                                                                                             |
| ---------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Company                | Northstar Labs                     | Refer to the company fixture by its visible name if present.                                                       |
| Job                    | Frontend Engineer — Remote — Draft | Use only if a matching fixture is visible; otherwise demonstrate with a visible job and describe its actual state. |
| Candidate              | Linh Tran (synthetic)              | Search for a visible fixture by name; do not enter invented contact details.                                       |
| Admin company decision | Pending → verified preview         | Describe as local UI preview, not a persisted verification.                                                        |
| Moderation decision    | Pending → approved preview         | Describe as local UI preview, not a persisted moderation decision.                                                 |
| Report                 | Content concern — open             | Use a visible report fixture if available; do not imply a report API exists.                                       |

The names and scenario labels above are fictional examples, not authoritative fixture contents. Avoid adding email addresses, telephone numbers, tax identifiers, access tokens, cookies, or other personal/secret values to screenshots or demo notes.

## Data handling rules

- Prefer the records already visible in the local fixtures under `apps/web/src/features/employer/data/` and `apps/web/src/features/admin/data/`.
- Do not edit fixture files solely to make the narration match this table.
- If an example record is absent, narrate the behavior using a visible record and call out that it is preview data.
- A refresh may restore fixture defaults. Do not promise persistence across refreshes or workspaces.
- Do not use production accounts or real personal records for this demo.
