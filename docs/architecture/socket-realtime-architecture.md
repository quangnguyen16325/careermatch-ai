# Realtime WebSocket Architecture & Room Isolation Specification

**Document Version:** 1.0.0  
**Effective Date:** 2026-11-24  
**Target Module:** `apps/api/src/notifications`  
**Related Epics / Issues:** [CM-028], [CM-030] (#28, #30)

---

## 1. Overview & High-Level Architecture

CareerMatch AI utilizes a real-time event pipeline built on **Socket.IO** (v4.x) and **NestJS WebSockets** (`NotificationsGateway`) to push instant notifications (application status updates, interview schedules, employer verification decisions, and moderation alerts) to connected clients.

The realtime infrastructure guarantees three foundational properties:
1. **Strict Multi-Tenant Isolation:** Users receive only notifications destined for their authenticated user ID.
2. **Session Freshness Verification:** Sockets re-verify the active authentication state upon message emission to prevent stale session leaks.
3. **Resilient Reconnection Reconciliation:** Gracefully handling network drops, mobile sleep cycles, and reconnection backlog catch-up.

---

## 2. Authentication Handshake & Protocol Flow

Every WebSocket connection must establish cryptographic identity during the connection handshake.

```
Client (Browser / Mobile)                               Gateway (NestJS API)
          |                                                       |
          | ----- 1. WSS Handshake (auth.token / header) -------> |
          |                                                       |
          |                                              Verify Token via
          |                                             SessionService.me()
          |                                                       |
   [Token Valid]                                                  |
          | <---- 2. emit("connected", { status: "ok" }) -------- |
          |       (Client auto-joined to "user:<userId>")         |
          |                                                       |
   [Token Invalid / Missing]                                      |
          | <---- 2. emit("error", { AUTHENTICATION_REQUIRED }) --|
          |       (Socket immediately forcibly disconnected)      |
```

### Handshake Resolution Details

1. **Token Extraction:**
   - Precedence 1: `client.handshake.auth?.token`
   - Precedence 2: `client.handshake.headers?.authorization`
2. **Bearer Token Normalization:**
   Tokens without the `Bearer ` prefix are automatically normalized prior to session validation:
   ```typescript
   const token = rawToken.startsWith('Bearer ') ? rawToken : `Bearer ${rawToken}`;
   ```
3. **Rejection Semantics:**
   - Missing token: Disconnect with code `AUTHENTICATION_REQUIRED`, message `'Authentication token required'`.
   - Expired or malformed token: Disconnect with code `AUTHENTICATION_REQUIRED`, message `'Invalid or expired token'`.

---

## 3. Multi-Tenant Room Isolation Scheme

Socket.IO provides logical broadcast channels called rooms. To prevent cross-tenant data leaks:

1. **Room Partitioning Format:**
   ```
   user:<userId>
   ```
   *Example:* `user:11111111-2222-4333-8444-555555555555`

2. **Automatic Room Enrollment:**
   Immediately following successful token validation, the gateway enrolls the socket into `user:${user.id}`.

3. **Restricted Room Access:**
   Clients are forbidden from arbitrarily subscribing to foreign user rooms. The server controls room membership exclusively during the authenticated connection lifecycle.

---

## 4. Delivery Protocol & In-Flight Re-Validation

When events are published from background services (e.g., `ApplicationService`, `InterviewService`), the gateway executes `deliverCommitted`:

```typescript
async deliverCommitted(
  userId: string,
  event: 'created' | 'read' | 'deleted',
  payload: Record<string, unknown>,
  unreadCount: number,
): Promise<void>
```

### In-Flight Session Verification Invariant

Before broadcasting sensitive notification payloads across sockets connected to `user:${userId}`:
1. The gateway queries all active sockets in `user:${userId}` via `server.in(room).fetchSockets()`.
2. For each connected socket, it performs a live session check against `SessionService.me(socket.data.authorization)`.
3. If the user session has been revoked, terminated, or changed identity:
   - The compromised socket is immediately severed (`socket.disconnect(true)`).
   - No event payload is emitted to that socket.
4. If verified, events are emitted:
   - **New Notification:** `notification` and `notification:new` (with payload).
   - **Marked Read:** `notification:read` (with payload and updated `unreadCount`).
   - **Deleted:** `notification:deleted` (with payload).
   - **Count Sync:** `notification:unread-count` (with `{ unreadCount }`).

---

## 5. Heartbeat & Connection Recovery Strategy

1. **Heartbeat Protocol:**
   Clients may emit `'ping'` to verify end-to-end transport latency. The server immediately returns:
   ```json
   {
     "event": "pong",
     "timestamp": "2026-11-24T09:35:00.000Z"
   }
   ```
2. **Reconnection & Backlog Catch-Up:**
   When a client reconnects following network interruption:
   - The client establishes a new authenticated socket session.
   - The client invokes `GET /notifications/unread-count` to calibrate the badge.
   - The client invokes `GET /notifications?limit=20` to pull any notifications committed to the database while offline.
