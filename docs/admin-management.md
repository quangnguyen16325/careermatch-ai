# Admin Management, Dashboard Metrics, and Recruitment Testing (CM-094, CM-095, CM-096)

This document specifies the Phase 5 administration, audit logging, dashboard metrics, and end-to-end recruitment verification architecture.

---

## 1. Scope & Capabilities

- **User Moderation (CM-094)**:
  - Query users with role, status, and insensitive multi-entity search (`email`, `student.fullName`, `employer.fullName`, `company.name`).
  - View individual user details, profiles, and associated audit logs.
  - Moderate account statuses (`ACTIVE` vs `SUSPENDED`).
  - Strict guardrails: Admin accounts cannot be suspended or demoted away from `ACTIVE`, and administrators cannot suspend their own active session.
  - Active session invalidation upon user suspension.

- **Violation Reports & Auditing (CM-094)**:
  - Report submission against verified targets: `JOB`, `COMPANY`, `USER`.
  - Whitelist validation and entity existence verification before report registration.
  - Audit log recording for all administrative actions (`USER_STATUS_UPDATED`, `REPORT_CREATED`, `REPORT_STATUS_UPDATED`).

- **Dashboard Metrics (CM-095)**:
  - Aggregate statistics across Users (total, active, suspended, pending, student, employer, admin).
  - Aggregate statistics across Companies (total, verified, pending, rejected).
  - Aggregate statistics across Jobs (total, published, pending approval, rejected).
  - Aggregate statistics across Applications (submitted, reviewing, shortlisted, interview, accepted, rejected).
  - Aggregate statistics across Reports (open, reviewing, resolved, dismissed).
  - Chronological feed of recent administrative audit activities.

- **Recruitment E2E & Integration Suite (CM-096)**:
  - Full recruitment transition contracts tested across Nest HTTP boundaries (`recruitment.e2e-spec.ts`).
  - Admin management and platform metrics HTTP contracts (`admin.e2e-spec.ts`).
  - Multi-service recruitment lifecycle integration suite (`recruitment-lifecycle.spec.ts`).
  - Disposable PostgreSQL integration suite (`admin.database.mjs`).

---

## 2. API Reference

### User Management
- `GET /api/v1/admin/users`: List users (filters: `page`, `limit`, `role`, `status`, `search`).
- `GET /api/v1/admin/users/:id`: Get full user detail and audit logs.
- `PATCH /api/v1/admin/users/:id/status`: Update user account status (`status`: `ACTIVE` | `SUSPENDED`, optional `reason`).

### Reports
- `POST /api/v1/reports`: Submit violation report (`targetType`: `JOB` | `COMPANY` | `USER`, `targetId`, `reason`, `details`).
- `GET /api/v1/admin/reports`: List violation reports (filters: `page`, `limit`, `status`, `targetType`).
- `GET /api/v1/admin/reports/:id`: Get report by ID.
- `PATCH /api/v1/admin/reports/:id`: Update report status (`status`: `REVIEWING` | `RESOLVED` | `DISMISSED`, optional `resolutionNotes`).

### Dashboard & Auditing
- `GET /api/v1/admin/dashboard/metrics`: Query platform summary metrics and recent activity feed.
- `GET /api/v1/admin/audit-logs`: Query audit trail (filters: `page`, `limit`, `action`, `entity`, `actorId`).

---

## 3. Verification Commands

```bash
# Unit & integration test suites
pnpm --filter api test

# End-to-end HTTP contract tests
pnpm --filter api test:e2e

# Real PostgreSQL integration in disposable Docker stack
docker compose exec -T -e ADMIN_TEST_DISPOSABLE=1 api node test/admin.database.mjs
```
