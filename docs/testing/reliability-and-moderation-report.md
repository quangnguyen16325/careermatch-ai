# Service Reliability, Health Probes & Moderation Test Report

**Report Version:** 1.0.0  
**Execution Date:** 2026-11-24  
**Author / Quality Engineer:** Nguyen Duc Hoang Huy (`NguyenDucHoangHuy`)  
**Target Milestone:** High-Availability Reliability & Moderation Verification  
**Associated Issues:** [CM-028], [CM-030], [CM-083], [CM-094] (#28, #30, #83, #94)

---

## 1. Executive Summary

This report documents the verification and test execution results for CareerMatch AI's service liveness probes, database connection pool resilience, transactional email security, and administrative moderation boundaries.

All 13 newly implemented automated test assertions executed on Vitest and achieved a **100% pass rate** with zero regressions.

---

## 2. Test Execution Summary

| Test Suite | Spec File | Scenarios Executed | Status | Execution Duration |
| :--- | :--- | :--- | :--- | :--- |
| **Health Probe & Pool Resilience** | `apps/api/test/health-liveness-resilience.spec.ts` | 3 tests | **PASSED** | ~1.1s |
| **Account Mail & Fragment Security** | `apps/api/test/account-mail-delivery.spec.ts` | 4 tests | **PASSED** | ~1.1s |
| **Moderation Review Boundaries** | `apps/api/test/moderation-dto-boundaries.spec.ts` | 6 tests | **PASSED** | ~1.3s |
| **Total Automated Assertions** | **3 Test Files** | **13 Scenarios** | **100% PASS** | **< 3.5s** |

---

## 3. Detailed Verification Results

### 3.1 Health Probe Isolation & Pool Starvation Resilience
- **Liveness Independence:** Verified that `GET /health` executes as a lightweight, zero-IO probe returning status `ok` and server timestamp.
- **Connection Pool Isolation:** Verified that when database connections suffer latency or pool starvation (Prisma `P2024`), the liveness probe remains responsive, preventing cascading container reboot loops.
- **Platform Principle:** Verified that root endpoint `GET /` serves semantic version and the core human-in-the-loop philosophy (*"AI supports decisions; people make them."*).

### 3.2 Account Mail Transport Security & Fragment Tokens
- **Port Boundary Validation:** Verified that `SMTP_PORT` strictly enforces integer boundaries `[1, 65535]`.
- **Origin Hardening:** Verified that `AUTH_PUBLIC_WEB_URL` is prohibited from embedding search queries or credentials.
- **Protocol Security:** Verified that cleartext `http:` is strictly rejected in production environments.
- **Fragment Token Security:** Verified that single-use tokens are bound to URL hash fragments (`#token=...`), preventing credential leaks in HTTP `Referer` headers and proxy logs.

### 3.3 Moderation Boundaries & State Transitions
- **Company Verification:** Verified valid state transitions (`VERIFIED`, `REJECTED`) and auto-trimming on justification reasons.
- **Job Moderation:** Verified allowable states (`PUBLISHED`, `REJECTED`, `CLOSED`) and rejection of invalid status inputs (`DRAFT`, `ARCHIVED`).
- **Length Capping:** Verified that moderation reasons exceeding 1,000 characters are strictly rejected at the API boundary.

---

## 4. Regulatory & Architectural Sign-Off Matrix

| Requirement | Category | Specification Document | Automated Test Suite | Sign-Off |
| :--- | :--- | :--- | :--- | :--- |
| **Liveness Probing** | High Availability | `docs/architecture/health-check-and-pool-invariants.md` | `health-liveness-resilience.spec.ts` | **ACCEPTED** |
| **Token Transport Privacy** | OWASP Top 10 | `docs/architecture/email-delivery-and-retry-spec.md` | `account-mail-delivery.spec.ts` | **ACCEPTED** |
| **Moderation Gatekeeping** | Platform Safety | `docs/architecture/moderation-sla-and-verification.md` | `moderation-dto-boundaries.spec.ts` | **ACCEPTED** |
