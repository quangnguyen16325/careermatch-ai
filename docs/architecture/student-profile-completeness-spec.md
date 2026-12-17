# Student Profile Completeness Scoring & Strength Tiering Specification

**Document Version:** 1.0.0  
**Effective Date:** 2026-11-24  
**Target Modules:** `apps/api/src/students`, `apps/api/src/jobs`  
**Related Epics / Issues:** [CM-020], [CM-054], [CM-055], [CM-030] (#54, #55, #30)  

---

## 1. Context & Motivation

High-quality candidate profile data directly correlates with effective AI matching and recruiter engagement. To encourage students to provide comprehensive academic, project, and skill information, CareerMatch AI provides a real-time, deterministic Profile Completeness Score ($C \in [0, 100\%]$).

Rather than an arbitrary single metric, completeness evaluates 5 discrete educational and professional dimensions, awarding up to 20 percentage points per category.

---

## 2. Evaluation Dimensions & Point Distribution

| Dimension | Checked Profile Fields | Maximum Points | Incremental Scoring Rule |
| :--- | :--- | :--- | :--- |
| **1. Identity & Basics** | `fullName`, `headline`, `location`, `graduationYear` | **20 pts** | 5 pts per populated field |
| **2. Professional Narrative** | `biography`, `careerGoal` | **20 pts** | 10 pts per populated field (min length >= 20 chars) |
| **3. Academic Education** | `education` JSON array | **20 pts** | 20 pts if length $\ge 1$ with valid school and degree |
| **4. Experience / Projects**| `experience`, `projects` JSON arrays | **20 pts** | 20 pts if either array has length $\ge 1$ |
| **5. Technical Skills** | `skills` relation array | **20 pts** | 7 pts (1 skill), 14 pts (2 skills), 20 pts ($\ge 3$ skills) |
| **Total Completeness** | | **100 pts** | Sum of earned dimension points |

---

## 3. Strength Tier Classification

The aggregated score translates into a clear strength status:

| Completeness Score | Strength Tier | User Interface Badge | Platform Capabilities |
| :--- | :--- | :--- | :--- |
| **$0\% - 49\%$** | `INCOMPLETE` | Warning / Needs Attention | Excluded from employer candidate search; restricted match score |
| **$50\% - 79\%$** | `BASIC` | Bronze / Basic Profile | Eligible for direct job application; standard matching enabled |
| **$80\% - 99\%$** | `COMPLETE` | Silver / High Quality | Priority placement in recruiter applicant searches |
| **$100\%$** | `ALL_STAR` | Gold / All-Star Profile | Top candidate badge on employer shortlists |

---

## 4. Prioritized Actionable Recommendations

When completeness is $< 100\%$, the system automatically emits ordered next-step guidance to maximize student momentum:

1. **Missing Skills:** *"Add at least 3 skills to unlock automated job matching (+20%)"*
2. **Missing Education:** *"Add your academic institution and major (+20%)"*
3. **Missing Experience:** *"Highlight your internships, course projects, or student club work (+20%)"*
4. **Missing Narrative:** *"Add your biography and career ambitions (+10% to +20%)"*
5. **Missing Basics:** *"Complete your headline and graduation year (+5% each)"*

---

## 5. Architectural & Security Invariants

1. **Strict Input Sanitization:** Whitespace-only strings (`"   "`) are treated as null/undefined and award 0 points.
2. **Deterministic Calculation:** No non-deterministic random scoring or LLM-dependent evaluation. Calculations are fully computable in $< 1\,\text{ms}$.
3. **Privacy Invariant:** Profile completeness calculations execute in-memory on the student's own record; no unconsented student data is exposed to third parties.
