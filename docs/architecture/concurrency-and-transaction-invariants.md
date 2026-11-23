# Database Concurrency, Transaction Isolation & Race Condition Invariants [CM-025, CM-030]

## 1. Overview
This architectural document specifies the transaction isolation levels, locking mechanisms, and race condition prevention strategies utilized in CareerMatch AI for the recruitment pipeline and notification delivery.

## 2. Core Concurrency Invariants
```mermaid
flowchart TD
    subgraph ClientLayer["Concurrent Client Requests"]
        Req1["Request 1 (Student Apply)"]
        Req2["Request 2 (Duplicate Double-Click)"]
    end

    subgraph ServiceLayer["NestJS Application Service"]
        Tx1["Database $transaction (Req 1)"]
        Tx2["Database $transaction (Req 2)"]
    end

    subgraph DatabaseLayer["PostgreSQL with ReadCommitted Isolation"]
        UC["Unique Constraint @@unique([studentId, jobId])"]
        Row1["Row Inserted (Status: SUBMITTED)"]
        Err["Violation Raised (Prisma P2002)"]
    end

    Req1 --> Tx1 --> UC --> Row1 --> Resp1["201 Created"]
    Req2 --> Tx2 --> UC --> Err --> Resp2["409 Conflict (APPLICATION_ALREADY_EXISTS)"]
```

## 3. Transaction Isolation Guarantees
| Scenario | Risk | Mitigation Strategy | Failure Response |
|---|---|---|---|
| **Duplicate Application** | Student double-clicks "Submit Application" | Database unique constraint `@@unique([studentId, jobId])` caught by Prisma `P2002` | `409 Conflict` (`APPLICATION_ALREADY_EXISTS`) |
| **Concurrent Status Decision** | Two HR managers review the same candidate simultaneously | Optimistic locking on application state and version counter | `409 Conflict` (`CONCURRENT_MODIFICATION_DETECTED`) |
| **Job Closure Race** | Student submits application at the exact millisecond job is closed | Atomic status check inside transaction `job.status === PUBLISHED` | `400 Bad Request` (`JOB_NOT_ACCEPTING_APPLICATIONS`) |
| **Double Interview Booking** | Recruiter sends two interview invitations concurrently | Unique constraint on application interview schedule index | `409 Conflict` (`INTERVIEW_ALREADY_SCHEDULED`) |

## 4. Notification Transaction Atomicity (Outbox Pattern)
Every recruitment state transition generates notification records inside the **same database transaction** as the status update. 
If the application status update fails or rolls back, zero notifications or audit log records are emitted, guaranteeing that external clients never receive phantom notifications.
