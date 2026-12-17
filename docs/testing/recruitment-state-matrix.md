# Recruitment State Machine & Transition Matrix (CM-025, CM-030)

## 1. Application Lifecycle State Machine

The recruitment workflow implements strict unidirectional transitions enforced by transactional database constraints:

```
[SUBMITTED]
   │
   ├──> [WITHDRAWN] (Candidate action)
   ├──> [REJECTED]  (Employer action)
   └──> [REVIEWING] (Employer action)
           │
           ├──> [REJECTED]
           └──> [SHORTLISTED]
                   │
                   └──> [INTERVIEW]
                           │
                           ├──> [ACCEPTED] (Hiring Outcome)
                           └──> [REJECTED] (Hiring Outcome)
```

### Transition Verification Matrix

| From State | Allowed Target State | Triggering Actor | Required Preconditions | Emitted Domain Event |
|---|---|---|---|---|
| `SUBMITTED` | `WITHDRAWN` | STUDENT | Application belongs to student | `APPLICATION_WITHDRAWN` |
| `SUBMITTED` | `REVIEWING` | EMPLOYER / ADMIN | Job belongs to employer's company | None |
| `SUBMITTED` | `REJECTED` | EMPLOYER / ADMIN | Job belongs to employer's company | `APPLICATION_REJECTED` |
| `REVIEWING` | `SHORTLISTED` | EMPLOYER / ADMIN | Employer note provided | `APPLICATION_SHORTLISTED` |
| `REVIEWING` | `REJECTED` | EMPLOYER / ADMIN | Feedback recorded | `APPLICATION_REJECTED` |
| `SHORTLISTED` | `INTERVIEW` | EMPLOYER / ADMIN | Scheduled interview proposed | `INTERVIEW_INVITATION` |
| `INTERVIEW` | `ACCEPTED` | EMPLOYER / ADMIN | Interview completed | `APPLICATION_ACCEPTED` |
| `INTERVIEW` | `REJECTED` | EMPLOYER / ADMIN | Final decision made | `APPLICATION_REJECTED` |

## 2. Invariants & Guardrails
1. **Uniqueness**: A student may hold at most one active application per job (`@@unique([jobId, studentId])`).
2. **Immutability of Terminal States**: Once an application reaches `ACCEPTED`, `REJECTED`, or `WITHDRAWN`, no subsequent status transitions are permitted.
3. **Withdrawal Protection**: If an interview has already been `ACCEPTED` by the student, withdrawal requires administrative review or interview cancellation first.
4. **Account State Coupling**: When a student or employer account is transitioned to `SUSPENDED`, in-flight requests are immediately rejected and refresh tokens revoked.
