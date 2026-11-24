# Moderation SLA & Entity Verification Architecture

**Document Version:** 1.0.0  
**Effective Date:** 2026-11-24  
**Target Modules:** `apps/api/src/companies`, `apps/api/src/jobs`, `apps/api/src/admin`  
**Related Epics / Issues:** [CM-083], [CM-094], [CM-030] (#83, #94, #30)

---

## 1. Scope & Trust Framework

To protect students from fraudulent employers, ghost jobs, and misleading compensation offers, CareerMatch AI enforces mandatory **Administrative Verification Gates** before any company or job posting can be published to the public search index.

---

## 2. Company Verification Lifecycle & Service Level Agreement (SLA)

```
[ Employer Submits Verification Documents ]
                     |
                     v
             +---------------+
             |    PENDING    |  (Target Review SLA: < 24 Hours)
             +-------+-------+
                     |
       +-------------+-------------+
       |                           |
       v                           v
+--------------+            +--------------+
|   VERIFIED   |            |   REJECTED   |
| (Jobs Active)|            | (Reason Sent)|
+--------------+            +--------------+
```

### Verification Invariants

1. **State Transitions:**
   - Permitted target states from `PENDING`: `VERIFIED` or `REJECTED`.
   - Modifying a verified company requires re-triggering verification if critical fields (taxCode, legalName) change.
2. **Review SLA:**
   - Platform target: Verification decision rendered within 24 business hours of document submission.
3. **Mandatory Justification on Rejection:**
   - Admin must submit a descriptive `reason` (e.g., *Invalid business tax code*).
   - Reason is trimmed, capped at 1,000 characters, and persisted in `AuditLog.details`.

---

## 3. Job Posting Moderation Transitions

Job moderation prevents offensive language, misleading qualifications, and undisclosed compensation.

| Initial State | Admin Action | Target State | Public Visibility | Notification Trigger |
| :--- | :--- | :--- | :--- | :--- |
| `DRAFT` | Employer Submits | `PENDING` | Hidden | Admin moderation queue alert |
| `PENDING` | Admin Approves | `PUBLISHED` | **Public** | Employer notified via WebSocket/Email |
| `PENDING` | Admin Rejects | `REJECTED` | Hidden | Employer receives rejection reason |
| `PUBLISHED`| Employer/Admin Closes| `CLOSED` | Read-only | Applicants notified of closure |

---

## 4. DTO Validation & Input Boundaries

Both `VerifyCompanyDto` and `ModerateJobDto` enforce strict boundary limits:
- **`status`:** Must be in the allowed target enum set (`IsIn`).
- **`reason`:** Auto-trimmed using `class-transformer` (`value.trim()`), max length 1,000 characters (`MaxLength(1000)`).
