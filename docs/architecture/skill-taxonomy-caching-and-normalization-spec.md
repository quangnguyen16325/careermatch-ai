# Skill Taxonomy Normalization & Synonym Resolution Caching Specification

**Document Version:** 1.0.0  
**Effective Date:** 2026-11-24  
**Target Modules:** `apps/api/src/catalog`, `apps/api/src/jobs`, `apps/api/src/cvs`  
**Related Epics / Issues:** [CM-020], [CM-104], [CM-030] (#104, #30)  

---

## 1. Problem Statement & Architecture Goals

In real-world resumes and job postings, skills are referenced under varying syntaxes, abbreviations, and casing:
- *"ReactJS"*, *"react.js"*, *"React"* $\to$ Canonical: `React`
- *"Node.js"*, *"NodeJS"*, *"node"* $\to$ Canonical: `Node.js`
- *"Postgres"*, *"PostgreSQL 15"*, *"psql"* $\to$ Canonical: `PostgreSQL`

Without a deterministic normalization and synonym resolution layer, skill matching exhibits false negatives, degrading candidate recommendation accuracy. Furthermore, high-frequency recommendation calculations query catalog skills repeatedly. An in-memory, high-throughput LRU cache with deterministic invalidation guarantees sub-millisecond response latency without overwhelming the PostgreSQL database.

---

## 2. Normalization Pipeline

Raw skill terms pass through a sequential 4-stage pipeline before catalog resolution:

```
[Raw String]
    │
    ▼
1. Unicode Normalization (NFC) & Trim Whitespace
    │
    ▼
2. Version & Suffix Stripping (e.g. "Python 3.12" -> "Python")
    │
    ▼
3. Punctuation & Case Normalization (slugification: "Node.js" -> "nodejs")
    │
    ▼
4. Synonym Dictionary / Alias Index Resolution
    │
    ▼
[Canonical Skill Record: { id, name, categoryId }]
```

---

## 3. In-Memory Cache Specifications

1. **Cache Structure:** Least Recently Used (LRU) with time-to-live (TTL).
2. **Parameters:**
   - `maxEntries`: $10{,}000$ items
   - `ttlMs`: $3{,}600{,}000\,\text{ms}$ ($1$ hour)
3. **Lookup Keys:**
   - `skill:id:<uuid>` $\to$ Cached Skill Entity
   - `skill:norm:<slug>` $\to$ Canonical Skill Entity
   - `category:tree` $\to$ Full Category & Skills Hierarchy
4. **Invalidation Protocol:**
   - Any create, update, or soft-delete operation in `AdminCatalogController` or `CatalogService` triggers immediate invalidation of related keys (`clear()` or targeted purge).
   - In distributed deployments, a Redis pub/sub message (`catalog:invalidate`) broadcasts eviction to all API pods.

---

## 4. Invariants & Guarantees

1. **Sub-Millisecond Hit Latency:** Cache hits resolve in $< 0.1\,\text{ms}$ in-memory.
2. **Zero False Positives:** Aliases are restricted to curated, validated dictionaries. Polysemous acronyms (e.g., "AI" vs "Illustrator") require explicit category context or fall back to verbatim matching.
3. **Graceful Fallback:** If a raw skill term cannot be resolved in the catalog or synonym index, it is preserved verbatim as an unverified/custom skill without throwing errors.
