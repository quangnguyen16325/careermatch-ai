# Audit Logging, Rate Limiter Resilience & Transactional Outbox Test Report

**Report Version:** 1.0.0  
**Execution Date:** 2026-11-24  
**Author / Quality Engineer:** Nguyen Duc Hoang Huy (`NguyenDucHoangHuy`)  
**Target Milestone:** Enterprise Hardening & High-Concurrency Reliability  
**Associated Issues:** [CM-006], [CM-028], [CM-030], [CM-095] (#06, #28, #30, #95)

---

## 1. Executive Summary

This report documents the verification and test execution results for CareerMatch AI's enterprise audit logging guardrails, sliding window rate limiter resilience, and asynchronous transactional outbox worker.

All 15 newly developed automated test scenarios passed with a **100% pass rate** on Vitest with zero regressions.

---

## 2. Test Suite Execution Summary

| Test Suite | Spec File | Scenarios Executed | Status | Execution Duration |
| :--- | :--- | :--- | :--- | :--- |
| **Admin Audit Log Query Bounds** | `apps/api/test/admin-audit-log-bounds.spec.ts` | 7 tests | **PASSED** | ~1.3s |
| **Rate Limiter Resilience & Quota** | `apps/api/test/rate-limiter-resilience.spec.ts` | 5 tests | **PASSED** | ~0.5s |
| **Transactional Outbox Worker** | `apps/api/test/notification-outbox-worker.spec.ts` | 3 tests | **PASSED** | ~1.0s |
| **Total Automated Assertions** | **3 Test Files** | **15 Scenarios** | **100% PASS** | **< 3.0s** |

---

## 3. Detailed Verification Results

### 3.1 Audit Log Query Bounds & Projection Hardening
- **Pagination Defaults & Clamping:** Verified that omitting `page` and `limit` defaults to `page: 1, limit: 20`. Validated that limits above `100` are strictly rejected by the DTO and clamped by the service, defending against unbounded table scans.
- **Malformed Filter Protection:** Verified that malformed, non-UUID `actorId` queries are rejected at the input boundary.
- **Credential Redaction:** Verified that projecting actor metadata includes exclusively `{ id, email, role }` and completely omits `passwordHash`.

### 3.2 Rate Limiter Sliding Window Resilience
- **Strict Burst Throttling:** Verified that `RegistrationGuard` allows exactly 10 requests and terminates the 11th with HTTP 429 and error code `RATE_LIMITED`.
- **Accurate Retry Guidance:** Verified that `retryAfter` calculates exact remaining window seconds (`1 <= retryAfter <= 60`).
- **IP Bucket Isolation:** Verified that high traffic on IP A does not deplete or impact the independent quota of IP B.
- **Memory Saturation Defense:** Verified that if internal IP tracking hits capacity (10,000 entries), untracked IPs are rejected with a 60-second cooldown to protect Node.js heap memory.
- **Quota Restoration:** Verified that advancing the clock past 60,000ms completely clears expired buckets and permits subsequent requests.

### 3.3 Transactional Outbox Pattern & SKIP LOCKED Concurrency
- **Atomic Dispatch:** Verified that `NotificationDispatcher.flush()` sequentially claims uncommitted events within an ACID transaction and emits them via `NotificationsGateway.deliverCommitted()`.
- **Dynamic Badge Sync:** Verified that unread counts are dynamically computed within the database transaction prior to frame delivery.
- **Multi-Pod Concurrency:** Verified that the re-entrancy guard prevents overlapping `flush()` executions within the same worker instance.
- **Automated Retention Purge:** Verified that delivered events older than 1 day are cleaned up during the flush cycle.

---

## 4. Sign-Off Acceptance

| Area | Invariant Reference | Implementation Artifact | Verification Result |
| :--- | :--- | :--- | :--- |
| **Audit Logs** | Query Bound & Attribution | `docs/architecture/audit-log-architecture.md` | **PASSED (7/7)** |
| **Rate Limiting** | Quota Isolation & Memory Defense | `docs/architecture/rate-limiting-and-failover-spec.md` | **PASSED (5/5)** |
| **Outbox Worker** | Non-Blocking SKIP LOCKED Delivery | `docs/architecture/transactional-outbox-pattern.md` | **PASSED (3/3)** |
