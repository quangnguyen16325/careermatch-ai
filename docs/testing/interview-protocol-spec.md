# Interview Scheduling & Hiring Decision Protocol [CM-027]

## 1. Overview
This protocol defines the formal workflows, communication contracts, idempotency rules, and outcome auditing for interview coordination and hiring decisions in CareerMatch AI.

## 2. Interview Invitation Flow
```mermaid
sequenceDiagram
    autonumber
    actor E as Employer
    participant S as CareerMatch API
    actor C as Candidate (Student)
    
    E->>S: POST /applications/:id/interviews (scheduledAt, duration, format)
    S-->>E: 201 Created (Interview ID, status: SCHEDULED)
    S-)C: Realtime Socket Notification (INTERVIEW_INVITED)
    
    alt Candidate Accepts
        C->>S: POST /interviews/:id/accept
        S-->>C: 200 OK (status: ACCEPTED)
        S-)E: Realtime Socket Notification (INTERVIEW_ACCEPTED)
    else Candidate Declines
        C->>S: POST /interviews/:id/decline (reason)
        S-->>C: 200 OK (status: DECLINED)
        S-)E: Realtime Socket Notification (INTERVIEW_DECLINED)
    end
```

## 3. Hiring Outcome Determinations
Following interview completion, the employer enters an authoritative hiring outcome:
- **`ACCEPTED` (Offer Extended / Hired)**: Candidate successfully completed evaluation and received an employment offer. Transition triggers celebratory notification and updates dashboard conversion metrics.
- **`REJECTED` (Not Selected)**: Candidate was not selected following interview. Requires respectful feedback delivery and archives application without deleting history.

## 4. Idempotency & Concurrency Invariants
1. **Single Terminal Decision**: Once a hiring outcome (`ACCEPTED` / `REJECTED`) is recorded, subsequent attempts to mutate the decision must return HTTP `409 CONFLICT` or be rejected with `INVALID_STATE_TRANSITION`.
2. **Double-Booking Prevention**: The system validates that interview timestamps do not conflict with existing scheduled interviews for the same candidate.
3. **Audit Trail**: Every interview schedule, response, and hiring decision must record timestamp, IP address, and actor ID in the audit log.
