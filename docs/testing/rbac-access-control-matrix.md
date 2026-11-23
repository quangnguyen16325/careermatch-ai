# Role-Based Access Control (RBAC) & Audit Compliance Matrix (CM-030)

## 1. Permission Matrix by Resource & Endpoint

| Endpoint Path | Method | Anonymous | STUDENT | EMPLOYER | ADMIN | Audit Log Created |
|---|---|---|---|---|---|---|
| `/auth/register` | POST | Allow | Deny | Deny | Deny | No |
| `/auth/login` | POST | Allow | Allow | Allow | Allow | No |
| `/auth/logout` | POST | Deny | Allow | Allow | Allow | No |
| `/jobs` (public) | GET | Allow | Allow | Allow | Allow | No |
| `/jobs/:id/apply` | POST | 401 | Allow | 403 | 403 | No (Outbox queued) |
| `/applications/my` | GET | 401 | Allow | 403 | 403 | No |
| `/applications/:id/withdraw` | POST | 401 | Allow (Owner) | 403 | 403 | No |
| `/applications/:id/review` | POST | 401 | 403 | Allow (Job Owner) | Allow | Yes |
| `/applications/:id/shortlist` | POST | 401 | 403 | Allow (Job Owner) | Allow | Yes |
| `/applications/:id/interviews` | POST | 401 | 403 | Allow (Job Owner) | Allow | Yes |
| `/interviews/:id/accept` | POST | 401 | Allow (Candidate) | 403 | 403 | Yes |
| `/admin/users` | GET | 401 | 403 | 403 | Allow | No |
| `/admin/users/:id/status` | PATCH | 401 | 403 | 403 | Allow | Yes (`USER_STATUS_UPDATED`) |
| `/reports` | POST | 401 | Allow | Allow | Allow | Yes (`REPORT_CREATED`) |
| `/admin/reports` | GET | 401 | 403 | 403 | Allow | No |
| `/admin/reports/:id` | PATCH | 401 | 403 | 403 | Allow | Yes (`REPORT_STATUS_UPDATED`) |
| `/admin/dashboard/metrics` | GET | 401 | 403 | 403 | Allow | No |
| `/admin/audit-logs` | GET | 401 | 403 | 403 | Allow | No |

## 2. Guard Execution Hierarchy
1. **`AuthGuard`**: Extracts Bearer token from `Authorization` header, validates signature and revocation status via `SessionService`. Fails with `401 AUTHENTICATION_REQUIRED` or `403 ACCOUNT_SUSPENDED`.
2. **`RolesGuard`**: Evaluates handler and class-level `@Roles(...)` metadata. Fails with `403 FORBIDDEN` if current user's role is not included.
3. **Domain Ownership Service**: Enforces entity ownership (e.g., student can only view/withdraw their own applications, employer can only evaluate applicants for their company's jobs).

## 3. Audit Log Compliance
Administrative actions persist immutable audit trail records in PostgreSQL:
- `actorId`: Foreign key to `User` who performed the mutation.
- `action`: Standardized action key (`USER_STATUS_UPDATED`, `REPORT_CREATED`, `REPORT_STATUS_UPDATED`).
- `entity`: Target domain entity (`User`, `Report`, `Job`, `Company`).
- `entityId`: Primary key of affected entity.
- `metadata`: JSON payload capturing before/after state diffs and admin resolution notes.
