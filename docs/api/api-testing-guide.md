# CareerMatch AI - Backend API Testing & Verification Guide [CM-030]

## 1. Quickstart with Postman / Bruno
Import `docs/api/careermatch-api.postman_collection.json` into Postman, Bruno, or Insomnia.
Set the collection variable `baseUrl`:
```
http://localhost:3000/api/v1
```

## 2. Seeded Test Credentials
| Role | Email | Password | Allowed Capabilities |
|---|---|---|---|
| **Student** | `student.alex@careermatch.local` | `Password123!` | Apply for jobs, track applications, view notifications |
| **Employer** | `recruiter.techcorp@careermatch.local` | `Password123!` | Manage jobs, review applicants, shortlist, invite to interview |
| **Admin** | `admin@careermatch.local` | `Password123!` | Moderate jobs, verify companies, audit logs, dashboard metrics |

## 3. Quick Terminal Verification via cURL
### Login as Student:
```bash
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"student.alex@careermatch.local","password":"Password123!"}'
```

### Fetch Unread Notification Count:
```bash
curl -X GET http://localhost:3000/api/v1/notifications/unread-count \
  -H "Authorization: Bearer <STUDENT_TOKEN>"
```

### Query Admin Dashboard Metrics:
```bash
curl -X GET http://localhost:3000/api/v1/admin/dashboard/metrics \
  -H "Authorization: Bearer <ADMIN_TOKEN>"
```

## 4. Standard Response Status Codes
- `200 OK`: Request succeeded.
- `201 Created`: Resource successfully created (Job, Application, Interview).
- `400 Bad Request`: Payload validation failed (`JOB_NOT_ACCEPTING_APPLICATIONS`).
- `401 Unauthorized`: Missing or malformed token (`AUTHENTICATION_REQUIRED`).
- `403 Forbidden`: Insufficient role permissions (`FORBIDDEN`).
- `409 Conflict`: Business invariant collision (`APPLICATION_ALREADY_EXISTS`).
