# Health Probes & Connection Pool Starvation Invariants

**Document Version:** 1.0.0  
**Effective Date:** 2026-11-24  
**Target Module:** `apps/api/src` (Core System Probes)  
**Related Epics / Issues:** [CM-030] (#30)

---

## 1. Overview & High-Availability Philosophy

CareerMatch AI operates in containerized environments (Docker, Kubernetes) where orchestration platforms periodically inspect service health to execute traffic routing and automated pod recycling.

The core service adheres to the standard Kubernetes dual-probe model:
1. **Liveness Probe (`/health`):** Verifies that the Node.js event loop is unblocked and the HTTP server is responsive.
2. **Readiness Probe (`/health/readiness`):** Verifies that downstream dependencies (PostgreSQL database pool, Redis cache) are reachable and accepting connections.
3. **Core Philosophy:** *“AI supports decisions; people make them.”* (Exposed at root `/` endpoint).

---

## 2. Liveness & Service Information Protocol

### Root Service Info (`GET /`)
Returns runtime service identification:

```json
{
  "name": "CareerMatch AI API",
  "version": "0.1.0",
  "principle": "AI supports decisions; people make them."
}
```

### Liveness Probe (`GET /health`)
Lightweight, zero-IO probe:
- **Response Status:** `200 OK`
- **Payload:**
  ```json
  {
    "status": "ok",
    "timestamp": "2026-11-24T10:10:00.000Z"
  }
  ```
- **Invariant:** The liveness probe MUST NOT query the database or external network services. If a database is slow or temporarily locked, restarting the Node.js pod will only amplify pool starvation across replicas.

---

## 3. Database Connection Pool Starvation Defense

Under heavy concurrent recruitment traffic (e.g., career fair spikes, deadline rushes):

1. **Connection Pool Configuration:**
   - Default pool size: `connection_limit = 20`
   - Pool timeout margin: `pool_timeout = 5` (seconds)
2. **Starvation Symptoms & Detection:**
   - When all database connections are engaged in active transactions, subsequent queries queue up.
   - If queue latency exceeds 5 seconds, Prisma raises `P2024` (*Timed out fetching a new connection from the connection pool*).
3. **Resilience Strategy:**
   - **Timeout Clamping:** Heavy analytical queries (e.g., audit log scans, dashboard aggregations) must enforce explicit query timeouts (`timeout: 5000`) so slow queries fail fast rather than permanently starving critical authentication and application submission paths.
   - **Circuit Breaking:** When consecutive connection timeouts occur, readiness probes gracefully report degraded status, prompting ingress load balancers to route traffic away from the saturated instance.
