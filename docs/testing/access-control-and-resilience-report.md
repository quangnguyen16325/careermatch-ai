# RBAC Access Control & Resilience Verification Report [CM-030]

## 1. Executive Summary
This report documents the verification of Role-Based Access Control (RBAC), AI matching fault tolerance, and recruitment input validation for the CareerMatch AI platform in accordance with the Definition of Done for issue **[CM-030]**.

## 2. Tripartite Role Separation Matrix
| Resource / Operation | Student Role | Employer Role | Admin Role | Anonymous (No Token) |
|---|---|---|---|---|
| View public job catalog | Allowed | Allowed | Allowed | Allowed |
| Submit job application (`/applications`) | **Allowed** | Blocked (`403`) | Blocked (`403`) | Blocked (`401`) |
| Manage company profile (`/companies`) | Blocked (`403`) | **Allowed** | Blocked (`403`) | Blocked (`401`) |
| Create / edit job listings (`/jobs`) | Blocked (`403`) | **Allowed** | Blocked (`403`) | Blocked (`401`) |
| Shortlist candidates (`/applications/:id/shortlist`) | Blocked (`403`) | **Allowed** | Blocked (`403`) | Blocked (`401`) |
| Moderate job listings (`/admin/jobs/:id/moderate`) | Blocked (`403`) | Blocked (`403`) | **Allowed** | Blocked (`401`) |
| Access platform audit logs (`/admin/audit-logs`) | Blocked (`403`) | Blocked (`403`) | **Allowed** | Blocked (`401`) |
| Access platform metrics (`/admin/dashboard/metrics`) | Blocked (`403`) | Blocked (`403`) | **Allowed** | Blocked (`401`) |

## 3. Security Invariants Verified
1. **Default-Deny Policy**: Any route lacking explicit `@Roles` metadata rejects all requests with HTTP `403 FORBIDDEN`.
2. **Standardized Error Payloads**:
   - Missing / invalid token: `{ code: "AUTHENTICATION_REQUIRED" }` (HTTP `401`).
   - Insufficient role privileges: `{ code: "FORBIDDEN" }` (HTTP `403`).
3. **Cross-Tenant Isolation**: Employers cannot access candidate applications outside their own registered company listings.

## 4. AI Matching Fault Tolerance & Resilience
- **Advisory Role**: The platform treats AI match scores as advisory. Under external AI service downtime, network timeouts, or invalid scores (`NaN`, out-of-bounds), recruitment workflows proceed uninterrupted.
- **Deterministic Skill Overlap Fallback**:
  $$\text{Match Percentage} = \text{round}\left(\frac{|\text{Required Skills} \cap \text{Candidate Skills}|}{|\text{Required Skills}|} \times 100\right)$$
- **Score Sanitization**: AI scores outside $[0, 100]$ or non-numeric types are clamped or treated as `null` ("Match score unavailable").

## 5. Automated Test Suite Summary
- `test/rbac-access-control.spec.ts`: 12 automated unit/integration tests verifying role boundaries and edge cases.
- `test/ai-matching-resilience.spec.ts`: 8 automated tests covering fault tolerance, score sanitization, and fallback calculations.
- `test/recruitment-dto-validation.spec.ts`: 8 automated tests ensuring string trimming, boundary lengths, and enum constraints.
