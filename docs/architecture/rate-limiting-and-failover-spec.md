# Distributed Rate Limiting & Failover Architecture Specification

**Document Version:** 1.0.0  
**Effective Date:** 2026-11-24  
**Target Module:** `apps/api/src/auth`, `apps/api/src/common/guards`  
**Related Epics / Issues:** [CM-006], [CM-030] (#06, #30)

---

## 1. Overview & Defensive Threat Model

CareerMatch AI protects authentication, account creation, password recovery, and token refresh endpoints against brute-force credential stuffing, distributed denial-of-service (DDoS), and rapid registration automated bots.

The rate limiting infrastructure guarantees:
1. **Isolated Quota Buckets:** Traffic on unauthenticated registration endpoints does not consume or starve the quota of legitimate users refreshing active sessions.
2. **Defensive Memory Bounding:** Rate tracking data structures cannot be exploited to induce process out-of-memory (OOM) crashes through IP spoofing floods.
3. **Deterministic Client Guidance:** Exhausted quotas yield HTTP 429 status codes with accurate, second-granular `retryAfter` guidance.

---

## 2. Guard Hierarchy & Quota Allocations

The NestJS backend implements tiered guards derived from `RegistrationGuard`:

```
                    +-----------------------------+
                    |      RegistrationGuard      |
                    | Limit: 10 req / 60s per IP  |
                    +--------------+--------------+
                                   |
         +-------------------------+-------------------------+
         |                         |                         |
         v                         v                         v
+------------------+     +-------------------+     +-------------------+
| RecoveryRateGuard|     | SessionRateGuard  |     | RefreshRateGuard  |
| Limit: 10 / 60s  |     |  Limit: 60 / 60s  |     |  Limit: 60 / 60s  |
+------------------+     +-------------------+     +-------------------+
```

### Allocation Breakdown

| Guard Name | Target Endpoints | Quota Limit | Window Duration | Rationale |
| :--- | :--- | :--- | :--- | :--- |
| **`RegistrationGuard`** | `POST /auth/register` | **10 requests** | 60 seconds | Prevents mass automated account creation and SMTP mailer budget exhaustion. |
| **`RecoveryRateGuard`** | `POST /auth/recover`, `POST /auth/reset` | **10 requests** | 60 seconds | Thwarts credential enumeration and email flooding attacks. |
| **`SessionRateGuard`** | `POST /auth/login`, `POST /auth/verify` | **60 requests** | 60 seconds | Accommodates frequent administrative and employer dashboard interactions while blocking brute force. |
| **`RefreshRateGuard`** | `POST /auth/refresh` | **60 requests** | 60 seconds | Multi-page frontend navigation rotates JWT tokens per navigation transition without user disruption. |

---

## 3. Sliding Window Invariants & Memory Bounds

### Automatic Eviction

During every request evaluation:
1. The guard iterates over active tracking entries and removes expired records:
   ```typescript
   const now = Date.now();
   for (const [key, entry] of this.attempts) {
     if (entry.resetAt <= now) this.attempts.delete(key);
   }
   ```
2. Key resolution defaults to `request.socket.remoteAddress ?? 'unknown'`.

### Memory Saturation Protection

To prevent attackers from deliberately flooding the server with millions of randomized spoofed IP addresses:
- **Maximum Tracked IPs:** `10,000`
- **Saturation Fallback:** If `this.attempts.size >= 10000`, new unrecorded IPs are immediately rejected with `429 RATE_LIMITED` and a 60-second cooldown period, safeguarding the Node.js event loop and heap memory.

---

## 4. HTTP 429 Response Semantics

When quota limit is exceeded:

```json
{
  "code": "RATE_LIMITED",
  "retryAfter": 42
}
```

- **HTTP Status:** `429 Too Many Requests`
- **`retryAfter`:** Number of whole seconds remaining until the 60-second window completes (`Math.ceil((entry.resetAt - now) / 1000)`).

---

## 5. Distributed Redis Failover Protocol

In production clustered deployments:
- **Primary:** Distributed Redis rate-limiting using atomic sliding logs or token bucket commands.
- **Failover:** If Redis becomes unavailable, `RedisIoAdapter` and rate limiter gracefully switch to the in-memory window mechanism, ensuring security invariants persist without bringing down the API gateway.
