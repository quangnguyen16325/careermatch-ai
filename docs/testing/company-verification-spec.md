# Company Verification & Compliance Test Specification [CM-015]

## 1. Overview
This document specifies the verification requirements, state transitions, security controls, and edge cases for employer company profile verification in CareerMatch AI.

## 2. Verification States and Allowed Transitions
```mermaid
stateDiagram-v2
    [*] --> PENDING: Employer profile submitted
    PENDING --> VERIFIED: Admin reviews and approves
    PENDING --> REJECTED: Admin rejects with mandatory note
    REJECTED --> PENDING: Employer resubmits required documents
    VERIFIED --> REJECTED: Fraud or violation detected by Admin
```

### State Definitions
| Status | Description | Allowed Actions |
|---|---|---|
| `PENDING` | Newly registered company awaiting documentation verification | Can create draft jobs; cannot publish jobs to candidates |
| `VERIFIED` | Tax ID, business license, and company domain authenticated | Can publish jobs, access candidate profiles, schedule interviews |
| `REJECTED` | Verification failed due to invalid documents or suspicious activity | Cannot publish; must update documentation and request re-review |

## 3. Security & Access Control Invariants
- **Non-Bypass Rule**: An employer account with `PENDING` or `REJECTED` status MUST NOT have their job postings approved or visible on the candidate job board.
- **Strict Auditing**: Every status transition (`PENDING` -> `VERIFIED`, `PENDING` -> `REJECTED`) generates an immutable `AuditLog` entry storing `actorId`, `targetId`, `action`, `previousState`, `newState`, and timestamp.
- **Reason Requirement**: Transitioning to `REJECTED` requires a non-empty `verificationNote` explaining the rejection to the employer.

## 4. Verification Check Matrix
| Check Item | Acceptance Criteria | Failure Action |
|---|---|---|
| Business Registration / Tax ID | Matches national corporate database registry | Flag for re-upload |
| Official Company Domain | Email domain matches verified corporate domain | Mark pending manual review |
| Location & Physical Presence | Real geographic address verified | Request utility bill / office lease |
| Contact Authorization | Submitting recruiter has HR/Executive authority | Reject with unauthorized warning |
