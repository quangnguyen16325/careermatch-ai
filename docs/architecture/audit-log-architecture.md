# Audit Logging Architecture & Query Bounds Specification

**Document Version:** 1.0.0  
**Effective Date:** 2026-11-24  
**Target Module:** `apps/api/src/admin`  
**Related Epics / Issues:** [CM-030], [CM-095] (#30, #95)

---

## 1. Purpose & Forensic Scope

CareerMatch AI maintains a tamper-evident, append-only **Audit Log** infrastructure to record administrative moderation decisions, role escalations, user status updates, company verification verdicts, and compliance actions.

The audit log serves three core compliance objectives:
1. **Forensic Accountability:** Every sensitive state mutation is permanently attributed to an authenticated administrative actor.
2. **Defensive API Boundaries:** Querying audit logs must enforce strict pagination limits and indexed search predicates to protect database memory and prevent denial-of-service (DoS) via unbounded result sets.
3. **Data Sanitization & Hygiene:** Detailed payload metadata must never capture or persist sensitive authentication credentials, session tokens, or unencrypted PII.

---

## 2. Relational Schema & Indexing Strategy

The audit log is represented by the `AuditLog` entity in PostgreSQL:

```prisma
model AuditLog {
  id        String   @id @default(uuid()) @db.Uuid
  actorId   String   @db.Uuid
  actor     User     @relation("AuditActor", fields: [actorId], references: [id])
  action    String
  entity    String
  entityId  String
  details   Json?
  ipAddress String?
  createdAt DateTime @default(now())

  @@index([action, createdAt])
  @@index([entity, entityId])
  @@index([actorId, createdAt])
}
```

### Composite Index Invariants

| Index | Target Predicate | Purpose |
| :--- | :--- | :--- |
| `[action, createdAt]` | `WHERE action = ? ORDER BY createdAt DESC` | Enables fast filtration of specific administrative actions (e.g., `ACCOUNT_SUSPENDED`, `COMPANY_VERIFIED`). |
| `[entity, entityId]` | `WHERE entity = ? AND entityId = ?` | Fetches historical changes specifically relating to a target resource (e.g., all changes applied to a specific Company). |
| `[actorId, createdAt]` | `WHERE actorId = ? ORDER BY createdAt DESC` | Forensically tracks all actions performed by a specific admin user. |

---

## 3. Query Bounds & Pagination Guardrails

The administrative audit endpoint (`GET /admin/audit-logs`) is protected by `QueryAuditLogsDto` and `AdminService.getAuditLogs`.

### Clamped Pagination Rules

1. **Page Number:**
   - Parameter: `page`
   - Default: `1`
   - Clamping: `Math.max(1, query.page ?? 1)`
2. **Page Limit:**
   - Parameter: `limit`
   - Default: `20`
   - Upper Bound: `100` (Clamped strictly via `Math.min(100, Math.max(1, query.limit ?? 20))`)
   - Rejection: DTO validation rejects `limit > 100` with HTTP `400 Bad Request`.
3. **Sorting Contract:**
   - Fixed ordering: `createdAt: 'desc'` guarantees newly appended records are immediately visible without table scanning.

---

## 4. Multi-Criteria Query Filtering Matrix

The endpoint supports composable filtering without requiring raw SQL concatenation:

| Query Parameter | DTO Type | Database Query Predicate |
| :--- | :--- | :--- |
| `action` | `string` | Exact match on `AuditLog.action` |
| `entity` | `string` | Exact match on `AuditLog.entity` |
| `actorId` | `UUIDv4` | Exact match on `AuditLog.actorId` (validated via `@IsUUID('4')`) |

---

## 5. Security & Credential Redaction Invariants

When emitting audit events from services:
1. **Pass-through Data:** Only operational IDs, decision reasons, and enum state transitions are recorded in `details`.
2. **Forbidden Fields:** Any payload containing keys such as `password`, `passwordHash`, `token`, `refreshToken`, `tokenDigest`, or `secret` must be stripped prior to inserting the `AuditLog` record.
