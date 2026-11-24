# Transactional Outbox Pattern & Asynchronous Delivery Architecture

**Document Version:** 1.0.0  
**Effective Date:** 2026-11-24  
**Target Module:** `apps/api/src/notifications`  
**Related Epics / Issues:** [CM-028], [CM-030] (#28, #30)

---

## 1. The Distributed Dual-Write Problem

In a distributed recruitment platform, core business actions trigger external side effects:
- An applicant applies for a job -> Emits real-time notification to hiring managers.
- An employer schedules an interview -> Pushes calendar invitations and web notifications to the candidate.
- An administrator approves a company -> Sends an account verification alert.

If an application updates the database and immediately invokes an external message broker or WebSocket gateway, a network drop between the two actions leads to **dual-write inconsistency** (e.g., application status updated, but notification lost forever).

CareerMatch AI eliminates this vulnerability using the **Transactional Outbox Pattern**.

---

## 2. Architecture Overview & Lifecycle

```
[ Domain Service (e.g. ApplicationService) ]
                  |
                  | 1. Single ACID DB Transaction
                  v
       +------------------------------------+
       | PostgreSQL Database                |
       |  - INSERT / UPDATE Domain Record   |
       |  - INSERT INTO NotificationOutbox  |
       +------------------------------------+
                  |
                  | 2. Asynchronous Polling with SKIP LOCKED
                  v
[ NotificationDispatcher Worker ]
                  |
                  | 3. deliverCommitted()
                  v
[ NotificationsGateway (Socket.IO) ] ----> [ Connected Clients ]
                  |
                  | 4. UPDATE "NotificationOutbox"
                  |    SET "processedAt" = clock_timestamp()
                  v
       +------------------------------------+
       | PostgreSQL Database                |
       +------------------------------------+
```

---

## 3. Worker Concurrency & SKIP LOCKED Mechanics

The background worker (`NotificationDispatcher`) executes `flush()` on a periodic 1-second interval (`setInterval`).

### Non-Blocking Multi-Pod Query

To prevent lock contention when multiple NestJS API instances run concurrently in Kubernetes or Docker containers, the outbox worker issues:

```sql
SELECT "id", "userId", "event", "payload"
FROM "NotificationOutbox"
WHERE "processedAt" IS NULL
ORDER BY "id"
LIMIT 25
FOR UPDATE SKIP LOCKED;
```

### Key Architectural Invariants

1. **`FOR UPDATE SKIP LOCKED`:**
   - Any rows currently being processed by Pod A are immediately bypassed by Pod B, completely eliminating deadlocks.
   - Workers never block waiting on locks held by peers.
2. **Transaction Isolation:**
   - Outbox rows are only visible to workers *after* the initiating transaction commits. Uncommitted or rolled-back domain operations never emit phantom notifications.
3. **Batch Sizing:**
   - Sized to `25` events per transaction iteration, balancing throughput and database lock duration.
4. **Accurate Badge Recalibration:**
   - For every outbox event, the worker dynamically calculates `unreadCount = count(where: { userId, readAt: null })` inside the transaction to prevent badge drift.

---

## 4. Retention Policy & Table Hygiene

Processed outbox records are automatically purged:

```sql
DELETE FROM "NotificationOutbox"
WHERE "id" IN (
  SELECT "id" FROM "NotificationOutbox"
  WHERE "processedAt" < now() - interval '1 day'
  LIMIT 100
);
```

- **Threshold:** Retained for 24 hours to support audit tracing and duplicate detection.
- **Batched Deletion:** Clamped to `100` rows per tick to avoid aggressive table locks or write-amplification on busy systems.
