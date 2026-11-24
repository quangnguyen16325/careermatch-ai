# Candidate Data Retention & Privacy Specification

**Document Version:** 1.0.0  
**Effective Date:** 2026-11-24  
**Target Modules:** `apps/api/src/students`, `apps/api/src/recruitment`, `apps/api/src/admin`  
**Related Epics / Issues:** [CM-025], [CM-030] (#25, #30)

---

## 1. Executive Summary & Regulatory Framework

CareerMatch AI connects student job seekers with hiring organizations and educational institutions. Because the platform processes sensitive Personally Identifiable Information (PII)—including resumes, educational history, contact details, and hiring evaluations—it must strictly adhere to international and domestic data protection regulations:

1. **General Data Protection Regulation (GDPR - Article 17):** Right to erasure ("right to be forgotten").
2. **Decree No. 13/2023/ND-CP (Vietnam Personal Data Protection Decree - PDPD):** Obligations regarding personal data deletion, anonymization, and data subject withdrawal of consent.
3. **Employer Audit & Pipeline Integrity:** Balancing data subject erasure rights with enterprise employer requirements for hiring compliance, affirmative action auditing, and pipeline historical metrics.

This document formalizes the data retention, soft-deletion, and irreversible pseudonymization architecture implemented in CareerMatch AI.

---

## 2. Data Classification Matrix

| Entity | Attributes | Sensitivity Tier | Retention Standard | Erasure / Anonymization Strategy |
| :--- | :--- | :--- | :--- | :--- |
| **User Identity** | `email`, `passwordHash` | **Tier 1 (High)** | Active account lifespan | Pseudonymize `email` to `anon-<uuid>@privacy.local`, scramble `passwordHash`, revoke all active sessions. |
| **Student Profile PII** | `fullName`, `headline`, `biography`, `location`, `careerGoal` | **Tier 1 (High)** | Active account lifespan | Overwrite with generic placeholder (`Candidate Anonymized`), set text attributes to `null`. |
| **Curriculum Vitae (CV)** | Binary PDF/DOCX files, parsed metadata | **Tier 1 (High)** | Active account lifespan | Securely unlink and purge from private storage (`STORAGE_DIR/cvs/`), delete `Cv` records. |
| **Education & Experience** | `education`, `experience`, `projects` (JSON arrays) | **Tier 2 (Medium)** | Active account lifespan | Reset JSON arrays to empty `[]`. |
| **Skills & Matches** | `StudentSkill`, `JobMatch` | **Tier 3 (Low)** | Active account lifespan | Purge associated relational links. |
| **Job Applications** | `Application`, `ApplicationStatusHistory` | **Tier 2 (Audit)** | 3 Years (Employer audit requirement) | **Preserve relational records** linked to the anonymized profile; wipe `coverLetter`. |
| **Interviews** | `Interview`, notes, meeting URLs | **Tier 2 (Audit)** | 3 Years | Preserve status and timestamp, purge `meetingUrl` and sensitive notes. |
| **Audit Logs** | `AuditLog` | **Tier 3 (System)** | 365 Days | Retain for forensic and legal audit compliance; actor ID preserved. |
| **Realtime Notifications** | `Notification`, `NotificationOutbox` | **Tier 3 (Transient)** | 90 Days (auto-purge) | Cascade delete upon account erasure. |

---

## 3. The Dual-Lifecycle Anonymization Architecture

In traditional relational schemas, a naive `CASCADE DELETE` on `User -> StudentProfile` breaks data integrity for employers by deleting historical `Application` records, causing company hiring reports and conversion funnels to shift retrospectively.

CareerMatch AI enforces a **Preserved Anonymization Model**:

```
+--------------------------------------------------------------+
|                        Data Subject                          |
|             Requests Right-to-be-Forgotten                   |
+------------------------------+-------------------------------+
                               |
                               v
+--------------------------------------------------------------+
|                 1. Identity & Auth Sanitization              |
|  - User.email -> "anonymized-<uuid>@privacy.local"           |
|  - User.status -> SUSPENDED                                  |
|  - User.passwordHash -> Random 64-byte entropy hash          |
|  - AuthSession -> Cascade DELETE all active refresh tokens   |
+------------------------------+-------------------------------+
                               |
                               v
+--------------------------------------------------------------+
|                 2. Student Profile Scrubbing                 |
|  - StudentProfile.fullName -> "Candidate Anonymized"         |
|  - StudentProfile.headline / biography / location -> null    |
|  - StudentProfile.education / experience / projects -> []    |
|  - StudentSkill -> DELETE records                            |
|  - Cv records & Storage Files -> Physical hard purge         |
+------------------------------+-------------------------------+
                               |
                               v
+--------------------------------------------------------------+
|                 3. Application Preservation                  |
|  - Application record REMAINS (status, submittedAt intact)   |
|  - Application.coverLetter -> null                           |
|  - ApplicationStatusHistory REMAINS (timeline intact)        |
|  - Employer analytics & conversion funnels remain 100% stable|
+--------------------------------------------------------------+
```

### Relational Integrity Invariants

1. **Foreign Key Protection:**
   The Prisma schema defines `Application` as:
   ```prisma
   model Application {
     studentId String         @db.Uuid
     student   StudentProfile @relation(fields: [studentId], references: [id])
     ...
   }
   ```
   No `onDelete: Cascade` exists between `StudentProfile` and `Application`. Attempting a hard-delete of `StudentProfile` raises a relational violation constraint, guaranteeing application history cannot be accidentally purged.

2. **Idempotence & State Immutability:**
   Once an account enters the `SUSPENDED` / `DELETED` state, authentication guards (`SessionRateGuard`, `JwtAuthGuard`) reject all incoming requests with `401 Unauthorized`.

---

## 4. Automated Data Lifecycle & Purge Schedules

| Data Category | Retention Limit | Execution Schedule | Cleanup Mechanism |
| :--- | :--- | :--- | :--- |
| **Unverified Registrations** | 30 Days | Daily Cron (`03:00 UTC`) | Hard delete `User` records with `status: PENDING_VERIFICATION` where `createdAt < NOW() - 30d`. |
| **Read Notifications** | 90 Days | Weekly Cron (`Sunday 04:00 UTC`) | Hard delete `Notification` records where `read = true` and `createdAt < NOW() - 90d`. |
| **Outbox Event Queue** | 7 Days | Daily Cron (`05:00 UTC`) | Hard delete `NotificationOutbox` where `published = true` and `createdAt < NOW() - 7d`. |
| **Session Blacklist / Tokens**| Expiration + 24h | Continuous via Redis TTL | Tokens expire naturally via Redis key TTL or database query filtering `expiresAt < NOW()`. |

---

## 5. Audit Logging Invariants

Every anonymization or erasure event produces an immutable `AuditLog` entry:

- **Action:** `CANDIDATE_DATA_ANONYMIZED`
- **Actor:** Candidate self-service or Admin moderation ID
- **Target ID:** User UUID
- **Metadata:**
  ```json
  {
    "previousStatus": "ACTIVE",
    "applicationsPreservedCount": 5,
    "cvFilesPurgedCount": 2,
    "complianceBasis": "GDPR_ARTICLE_17_RIGHT_TO_ERASURE",
    "timestamp": "2026-11-24T09:30:00.000Z"
  }
  ```
