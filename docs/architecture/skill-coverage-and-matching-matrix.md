# Skill Coverage and Match Recommendation Matrix Specification

**Document Version:** 1.0.0  
**Effective Date:** 2026-11-24  
**Target Modules:** `apps/api/src/jobs`, `apps/api/src/applications`, `apps/api/src/students`  
**Related Epics / Issues:** [CM-020], [CM-107], [CM-109], [CM-110], [CM-030] (#107, #109, #110, #30)  

---

## 1. Executive Summary & Objective

In CareerMatch AI, the rule-based skill coverage score ($S_{\text{skills}}$) provides an auditable, deterministic, and bias-free baseline for assessing how well a student's verified skills align with job requirements. Rather than acting as a black-box machine learning filter, this component produces explicit match signals, gap analyses, and plain-language explanations for both job-seeking students and hiring managers.

This specification details:
1. The mathematical formulation of weighted skill coverage.
2. Skill proficiency modifiers (`BEGINNER`, `INTERMEDIATE`, `ADVANCED`, `EXPERT`).
3. Categorization of skill alignment (`matched`, `missingRequired`, `missingOptional`).
4. Human-readable explainability templates for transparent decision-making.
5. Invariants regarding edge cases, missing data, and arithmetic overflow/underflow protection.

---

## 2. Mathematical Formulation & Weighting

A job listing $J$ defines a set of skill requirements $R_J = \{s_1, s_2, \dots, s_n\}$, where each skill requirement has an importance tier $T(s) \in \{\text{REQUIRED}, \text{OPTIONAL}\}$:
- $\text{Weight}(s) = 2.0$ when $T(s) = \text{REQUIRED}$
- $\text{Weight}(s) = 1.0$ when $T(s) = \text{OPTIONAL}$

A student profile $P$ contains a set of acquired skills $S_P = \{a_1, a_2, \dots, a_m\}$, where each skill has a proficiency level $L(a) \in \{\text{BEGINNER}, \text{INTERMEDIATE}, \text{ADVANCED}, \text{EXPERT}\}$:

| Proficiency Level | Multiplier ($\mu$) | Description |
| :--- | :--- | :--- |
| `BEGINNER` | $0.70$ | Foundational exposure, introductory academic coursework |
| `INTERMEDIATE` | $0.90$ | Practical applied experience in course projects or internships |
| `ADVANCED` | $1.00$ | Autonomous competency, production-grade project delivery |
| `EXPERT` | $1.00$ (capped) | Mastery / leadership in technology stack ($1.10$ raw credit capped at $1.00$) |

### Coverage Calculation Formula

For each skill requirement $s \in R_J$:
- If $s \in S_P$: $\text{Contribution}(s) = \text{Weight}(s) \cdot \min(1.0, \mu(s))$
- If $s \notin S_P$: $\text{Contribution}(s) = 0.0$

The raw skill coverage score $S_{\text{skills}}$ is the ratio of earned contributions to total potential requirement weights:

$$S_{\text{skills}} = \frac{\sum_{s \in R_J \cap S_P} \text{Weight}(s) \cdot \mu(s)}{\sum_{s \in R_J} \text{Weight}(s)}$$

Normalized boundaries:
$$S_{\text{skills}} = \min(1.0, \max(0.0, S_{\text{skills}}))$$

---

## 3. Boundary & Invariant Handling

1. **Zero Requirement Invariant:**  
   If a job posting does not declare any required or optional skills ($\sum_{s \in R_J} \text{Weight}(s) = 0$), $S_{\text{skills}}$ defaults to $1.0$ (neutral full pass) with the explanation: *"No technical skill prerequisites specified for this role."*
2. **Empty Student Profile Invariant:**  
   If a student has declared 0 skills, $S_{\text{skills}} = 0.0$, with all job requirements flagged under `missingRequiredSkills` and `missingOptionalSkills`.
3. **Idempotency & Determinism:**  
   Given the identical student skills and job skill requirements, the calculation function MUST return the identical score and explanation breakdown regardless of evaluation order or timezone.

---

## 4. Recommendation Bands and Explanations

Each computed score maps directly into an actionable recommendation tier:

| Match Tier | Score Range | Badge Color | User Explanation Template |
| :--- | :--- | :--- | :--- |
| **STRONG_MATCH** | $S_{\text{skills}} \ge 0.80$ | Emerald Green | *"Outstanding fit! You meet {matchedReqCount} of {totalReqCount} required skills."* |
| **GOOD_FIT** | $0.60 \le S_{\text{skills}} < 0.80$ | Amber Gold | *"Promising fit! You have key foundational skills, but lack: {missingReqNames}."* |
| **POTENTIAL_GAP** | $S_{\text{skills}} < 0.60$ | Slate Grey | *"Skill gap detected. Priority skills to acquire: {missingReqNames}."* |

---

## 5. Audit & Telemetry Invariant

When generated in the application flow (`POST /jobs/:id/recommendations` or `GET /applications/:id/match-breakdown`):
- All calculations MUST be logged with `studentId`, `jobId`, `score`, and `timestamp`.
- Calculation latency must strictly remain $< 5\,\text{ms}$ in-memory without blocking event loops.
