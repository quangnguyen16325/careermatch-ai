# Candidate Job Matching Scoring & Ranking Specification

**Document Version:** 1.0.0  
**Effective Date:** 2026-11-24  
**Target Modules:** `apps/api/src/applications`, `apps/ai`  
**Related Epics / Issues:** [CM-020], [CM-021], [CM-030] (#20, #21, #30)

---

## 1. Overview & Human-in-the-Loop Decision Model

CareerMatch AI's automated matching pipeline serves as a decision-support tool for recruiters and hiring managers. In alignment with our governing principle—*“AI supports decisions; people make them”*—the scoring system produces explainable, multi-dimensional alignment scores rather than opaque binary hiring decisions.

The algorithm evaluates candidate suitability across two primary dimensions:
1. **Deterministic Skill Overlap ($60\%$ weight):** Exact and catalog-synonymous skill requirements.
2. **Semantic Experience & Bio Similarity ($40\%$ weight):** Vector embedding cosine similarity between the job description and the candidate's profile/experience.

---

## 2. Mathematical Formulation & Normalization

The composite match score $S \in [0.0, 1.0]$ is computed as:

$$S = \min\left(1.0, \max\left(0.0, W_{\text{skills}} \cdot S_{\text{skills}} + W_{\text{semantic}} \cdot S_{\text{semantic}}\right)\right)$$

where:
- $W_{\text{skills}} = 0.60$
- $W_{\text{semantic}} = 0.40$

### Skill Overlap Calculation ($S_{\text{skills}}$)

Job skills are classified into two importance tiers:
- **Required Skills:** Weight $w_r = 2.0$
- **Optional / Preferred Skills:** Weight $w_o = 1.0$

$$S_{\text{skills}} = \frac{\sum_{i \in \text{Matched}} w_i}{\sum_{j \in \text{Total Job Skills}} w_j}$$

- **Zero-Division Invariant:** If a job posting specifies zero required or optional skills ($\sum w_j = 0$), $S_{\text{skills}}$ defaults to $S_{\text{semantic}}$, preventing `NaN` or `Infinity` arithmetic exceptions.

---

## 3. Recommendation Tier Thresholds

Candidates are segmented into intuitive recommendation bands:

| Tier | Score Range ($S$) | Display Badge | Recommendation Rationale |
| :--- | :--- | :--- | :--- |
| **High Match** | $S \ge 0.80$ | `Green / Strong Match` | Meets >= 80% of required skills with strong contextual experience. |
| **Moderate Match** | $0.60 \le S < 0.80$ | `Amber / Good Fit` | Demonstrates solid fundamentals; minor skill gaps addressable via onboarding. |
| **Low Match** | $S < 0.60$ | `Grey / Potential Gap` | Candidate lacks primary required technical skills or domain background. |

---

## 4. Deterministic Ranking Order

When an employer views the applicant ranking table (`GET /jobs/:id/applicants`), ties are broken deterministically:

```sql
ORDER BY 
  "matchScore" DESC, 
  "submittedAt" ASC, 
  "id" ASC
```

- **Fairness Guarantee:** Candidates who achieved identical match scores are ranked by submission time (earlier applicants receive priority), with UUID serving as the final deterministic tiebreaker.
