# Transactional Email Delivery & Security Specification

**Document Version:** 1.0.0  
**Effective Date:** 2026-11-24  
**Target Module:** `apps/api/src/auth` (`AccountMailService`)  
**Related Epics / Issues:** [CM-028], [CM-030] (#28, #30)

---

## 1. Scope & Security Purpose

CareerMatch AI dispatches cryptographic, single-use authentication tokens via transactional email for two critical identity operations:
1. **Email Verification (`VERIFY_EMAIL`):** Proving ownership of educational / corporate email domains during registration.
2. **Password Recovery (`RESET_PASSWORD`):** Initiating credential rotation following lost access.

Because email messages contain authorization credentials that grant access to student profiles and corporate employer accounts, the email subsystem implements rigorous cryptographic and transport-layer guardrails.

---

## 2. Token Delivery Security & Fragment Invariants

### The Referrer Leakage Threat

Traditional authentication emails place secrets in URL query strings (e.g., `https://careermatch.vn/reset?token=SECRET`). When the user clicks the link and their browser executes external analytics, fonts, or CDNs, the full URL query string is sent in HTTP `Referer` headers and captured in third-party and proxy server access logs.

### CareerMatch AI Solution: Fragment Hash Tokens

```
https://careermatch.vn/reset-password#token=c638f4d92a8e412...
                                     ^
                                     URL Hash Fragment
```

- **Invariant:** Secrets are placed exclusively in the URL fragment (`link.hash = new URLSearchParams({ token }).toString()`).
- **Standard Behavior:** RFC 3986 dictates that URL fragments are evaluated solely by the client browser DOM and are **never** transmitted in HTTP request lines, reverse proxy logs, or HTTP `Referer` headers.

---

## 3. Strict Configuration & Hostname Hardening

`AccountMailService` strictly validates operational parameters before attempting socket connections:

| Parameter | Validation Constraint | Security Justification |
| :--- | :--- | :--- |
| **`SMTP_PORT`** | Integer in range `[1, 65535]` | Blocks port injection and malformed socket parameters. |
| **`AUTH_PUBLIC_WEB_URL`** | No `username`, `password`, `search`, `hash` | Prevents embedded credential phishing and query manipulation. |
| **Pathname** | Strictly `'/'` | Ensures base origin clean mounting. |
| **Protocol** | Strictly `https:` (unless local demo) | Prevents cleartext transport of registration links over the internet. |
| **TLS Policy** | `requireTLS: true` when `MAIL_MODE !== 'local'` | Enforces TLS cryptographic handshake on port 587/465. |
| **SSRF Guards** | `disableFileAccess: true`, `disableUrlAccess: true` | Defends Nodemailer against local file disclosure or SSRF via attachments. |

---

## 4. SMTP Connection Timeouts & Lifecycle Management

To prevent slow or malicious SMTP relays from hanging Node.js worker threads:
- **`connectionTimeout`:** `5,000ms` (Max time to establish TCP connection)
- **`greetingTimeout`:** `5,000ms` (Max time to receive SMTP banner)
- **`socketTimeout`:** `10,000ms` (Max socket inactivity window)
- **Deterministic Cleanup:** Every transport must invoke `transport.close()` inside a `finally` block to prevent lingering open socket handles.

---

## 5. Retry Strategy & Dead Letter Queue (DLQ)

Transient network timeouts or SMTP 4xx greylisting trigger an exponential backoff schedule:

$$t_{\text{wait}} = \min(t_{\text{max}}, t_{\text{base}} \times 2^{\text{attempt}} + \text{jitter})$$

- **Max Retries:** 5 attempts.
- **Dead Letter State:** If 5 attempts fail, the dispatch record transitions to `FAILED_DEAD_LETTER` with forensic error traces recorded in the database, preserving queue velocity for other users.
