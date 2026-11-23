# Event-Driven & Realtime Notification Architecture (CM-028)

## 1. Outbox Pattern & Transactional Guarantee
To avoid dual-write inconsistencies between PostgreSQL database transactions and WebSocket emits, the notification subsystem uses the Transactional Outbox pattern:

```
[Business Operation] ──(Single Transaction)──> [Domain Entity Updated]
                                            └──> [NotificationOutbox Record]
                                                      │
                                             (Background Dispatcher)
                                                      │
                                                      v
                                        [NotificationsGateway (Socket.IO)]
                                                      │
                                             (Redis Adapter Pub/Sub)
                                                      │
                                                      v
                                            [Connected Client Sockets]
```

## 2. Event Types & Routing Rules

| Event Name | Intended Recipient | Payload Content | Delivery Guarantee |
|---|---|---|---|
| `NEW_APPLICATION` | Employer (Job Owner) | `jobId`, `applicationId`, `studentName` | At-least-once outbox + inbox record |
| `APPLICATION_WITHDRAWN` | Employer (Job Owner) | `jobId`, `applicationId`, `reason` | Realtime socket + inbox record |
| `APPLICATION_SHORTLISTED` | Student Applicant | `applicationId`, `jobTitle`, `companyName` | Realtime socket + inbox record |
| `INTERVIEW_INVITATION` | Student Applicant | `interviewId`, `scheduledAt`, `meetingUrl` | Realtime socket + inbox record |
| `INTERVIEW_CONFIRMED` | Employer | `interviewId`, `scheduledAt` | Realtime socket + inbox record |
| `INTERVIEW_DECLINED` | Employer | `interviewId`, `declineReason` | Realtime socket + inbox record |
| `APPLICATION_ACCEPTED` | Student Applicant | `applicationId`, `offerNotes` | Realtime socket + inbox record |
| `APPLICATION_REJECTED` | Student Applicant | `applicationId`, `feedback` | Realtime socket + inbox record |
| `NEW_REPORT` | Admins | `reportId`, `targetType`, `reporterId` | Broadcast to `role:ADMIN` room |

## 3. High-Availability & Scalability
- **Horizontal Replicas**: Socket.IO connections are load-balanced across multiple API instances using `@socket.io/redis-adapter`.
- **Authentication**: WebSocket handshake enforces JWT verification via `SessionService.me`. Expired or revoked sessions disconnect immediately.
- **Idempotency**: Clients de-duplicate incoming notifications using unique `eventKey` (`@@unique([userId, eventKey])`).
