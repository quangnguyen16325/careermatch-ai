# Job Posting Lifecycle & Moderation Specification [CM-016]

## 1. Overview
This specification details the lifecycle stages, content moderation guidelines, automated validation checks, and administrator review workflows for job postings in CareerMatch AI.

## 2. Job Lifecycle State Machine
```mermaid
stateDiagram-v2
    [*] --> DRAFT: Employer creates listing
    DRAFT --> PENDING_APPROVAL: Employer submits listing
    PENDING_APPROVAL --> DRAFT: Employer withdraws submission
    PENDING_APPROVAL --> PUBLISHED: Admin approves listing
    PENDING_APPROVAL --> REJECTED: Admin rejects with reason
    PUBLISHED --> CLOSED: Employer or Admin closes listing
    REJECTED --> DRAFT: Employer updates listing per feedback
    CLOSED --> [*]
```

## 3. Transition Rules & Preconditions
| Transition | Initiator | Required Conditions | Post-actions |
|---|---|---|---|
| `DRAFT` -> `PENDING_APPROVAL` | Employer | Title, description, category, and >= 1 skill defined | Lock listing from live editing |
| `PENDING_APPROVAL` -> `PUBLISHED` | Admin | Company verified, no policy violations | Make discoverable to candidates |
| `PENDING_APPROVAL` -> `REJECTED` | Admin | Reason provided (minimum 10 characters) | Notify employer with feedback |
| `PENDING_APPROVAL` -> `DRAFT` | Employer | Listing not yet reviewed | Return editing ownership to employer |
| `PUBLISHED` -> `CLOSED` | Employer/Admin | End of recruitment cycle or filled role | Remove from search and match index |

## 4. Moderation Quality & Safety Standards
1. **Accurate Salary & Compensation**: Clearly state base compensation range, bonus structure, or "Competitive" flag.
2. **Non-Discriminatory Language**: Prohibit discriminatory requirements regarding gender, age, ethnicity, or disability.
3. **Explicit Skill Tagging**: Require at least one verified skill taxonomy tag to enable semantic AI matching.
4. **Legitimate Employment**: Prohibit pyramid schemes, unpaid speculative tasks, or fee-to-apply postings.
