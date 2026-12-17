# API Security Headers, Content-Type & CORS Policy Specification

**Document Version:** 1.0.0  
**Effective Date:** 2026-11-24  
**Target Modules:** `apps/api/src/main.ts`, `apps/api/src/notifications`  
**Related Epics / Issues:** [CM-030] (#30)

---

## 1. Threat Model & OWASP Alignment

As an enterprise recruitment and matching platform handling resume uploads, administrative evaluations, and identity tokens, CareerMatch AI enforces strict HTTP defense-in-depth headers aligned with **OWASP API Security Top 10**.

---

## 2. Defensive Security Headers

The NestJS gateway enforces mandatory headers across all HTTP responses:

```http
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Strict-Transport-Security: max-age=31536000; includeSubDomains
Referrer-Policy: strict-origin-when-cross-origin
```

### Protection Standards

| Security Header | Standard Setting | Attack Vector Neutralized |
| :--- | :--- | :--- |
| **`X-Content-Type-Options`** | `nosniff` | Prevents browsers from MIME-sniffing responses (e.g., executing uploaded candidate resume bytes as HTML or JavaScript). |
| **`X-Frame-Options`** | `DENY` | Eliminates Clickjacking attacks by forbidding the embedding of CareerMatch API endpoints within third-party `<frame>` or `<iframe>` elements. |
| **`Strict-Transport-Security`** | `max-age=31536000; includeSubDomains` | Mandates HTTPS across all production domains, thwarting SSL stripping and man-in-the-middle (MitM) packet interception. |
| **`Referrer-Policy`** | `strict-origin-when-cross-origin` | Protects authentication paths and single-use link tokens from leaking full URL metadata across origins. |

---

## 3. Cross-Origin Resource Sharing (CORS) Policy

CareerMatch AI maintains strict origin boundaries to prevent malicious web scripts from accessing candidate data or initiating authenticated actions on behalf of logged-in sessions:

```typescript
const origin = this.config.get<string>('WEB_ORIGIN', 'http://localhost:5173');

// Server configuration
cors: {
  origin,
  credentials: true,
}

// Low-level socket handshake validator
allowRequest: (req, done) => done(null, req.headers.origin === origin);
```

### CORS Invariants

1. **Explicit Origin Match:**
   - Wildcards (`origin: '*'`) are strictly prohibited in conjunction with credentials (`credentials: true`).
   - The origin must match the explicitly configured frontend client domain (`WEB_ORIGIN`).
2. **WebSocket Handshake Validation:**
   - Both HTTP polling and WebSocket upgrades examine `req.headers.origin`. If the origin does not match `WEB_ORIGIN`, the handshake is terminated prior to socket allocation.

---

## 4. Session Cookie Hardening Invariants

Authentication session cookies adhere to the highest security parameters:
- **`HttpOnly: true`:** Prevents client-side scripts from reading session identifiers via `document.cookie`, mitigating credential theft from XSS vulnerabilities.
- **`SameSite: 'Lax'`:** Protects against Cross-Site Request Forgery (CSRF) by preventing browsers from attaching session cookies to cross-site POST requests.
- **`Secure: true`:** Guaranteed in production to ensure cookies are transmitted exclusively over encrypted TLS connections.
