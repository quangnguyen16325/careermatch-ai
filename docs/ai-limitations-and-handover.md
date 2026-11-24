# AI System Limitations, Provider Boundaries & Engineering Handover

**Document Version:** 1.0.0  
**Date:** 2026-11-24  
**Author:** Noooark (`acekhoi2005@gmail.com`)  
**Target Milestone:** Epic #24 — Job Recommendation, Evaluation & Limitations  
**Associated Issues:** [CM-024] (#112 - AI Limitations, Demo Scenarios & Technical Handover)

---

## 1. Executive Overview

CareerMatch AI (`services/ai`) provides intelligent resume parsing, skill normalization, vector embedding generation, and hybrid matching score formulation for internships and entry-level positions.

To ensure test repeatability, cost predictability, and zero external dependency risk during CI/CD evaluation, the current MVP release employs deterministic, boundary-enforced mock implementations and local vector representations.

This document outlines the operational boundaries, known system limitations, defensive constraints, and the strategic handover roadmap for Phase 2 production rollout.

---

## 2. Current Architecture & Provider Boundaries

### 2.1 Provider Architecture
The FastAPI microservice is designed around a decoupled provider architecture:
- **`mock` Provider:** Deterministic, regex-anchored skill extraction and hashing-based vector embeddings. Used in automated testing, development, and offline demo environments.
- **Provider Isolation:** Provider logic is isolated within `services/ai/app/provider.py`, `services/ai/app/embeddings.py`, and `services/ai/app/parsers.py`. Switching provider implementations requires no modifications to the REST API contracts or client schemas.

### 2.2 Security & Resource Constraints
- **Document Ingestion Limits:**
  - Maximum PDF pages: 20 pages.
  - Maximum DOCX paragraphs: 500 paragraphs.
  - Maximum extracted text length: 100,000 characters.
  - Malformed documents, encrypted PDFs, ZIP bombs, and external XML entity expansions (XXE) are safely aborted with HTTP 422.
- **Memory & Process Isolation:**
  - Document parsing executes in isolated worker subprocesses to prevent parser vulnerabilities or native library memory leaks from affecting the primary API server.

---

## 3. Known Limitations

### 3.1 Document Parsing & OCR Scope
- **Scanned Resumes / Image-Only PDFs:** The current parser extracts native digital text streams (`pypdf` / `python-docx`). Scanned PDFs (pure bitmap images without an embedded text layer) return an error code `CV_TEXT_UNREADABLE`.
  - *Mitigation in Phase 2:* Introduce an asynchronous OCR worker pipeline (using Tesseract or Google Cloud Vision API) for documents lacking native text streams.
- **Complex Multi-Column Layouts:** Complex graphic design CVs (multi-column sidebars, infograms) may experience text stream interleaving during linear extraction.

### 3.2 Skill Extraction & Normalization Taxonomy
- **Vocabulary Bounds:** Skill extraction operates against a curated taxonomy (`KNOWN_SKILLS`). While common technologies (`python`, `fastapi`, `react`, `docker`, `postgresql`, `redis`, etc.) are recognized and normalized, emerging frameworks or obscure library names not in the dictionary will not be extracted under the mock engine.
- **Contextual Disambiguation:** Certain polysemous terms (e.g., "Go" as a programming language vs. "go" as an English verb) require sentence-level part-of-speech context.

### 3.3 Semantic Embeddings Formulation
- **Feature-Hashed Vectorization:** The deterministic embedding generator computes 64-dimensional normalized vector representations via token hashing and character n-gram distribution.
  - *Accuracy:* Sufficient for capturing structural similarity, keyword frequency correlation, and semantic overlap in deterministic CI environments.
  - *Limitation:* Does not capture deep contextual nuances or latent conceptual reasoning that large transformer-based models (e.g. Gemini `text-embedding-004` or `sentence-transformers`) provide.

### 3.4 Strict Human Advisory Invariant
- **Non-Automated Hiring:** The system strictly enforces `advisory_only: true` on all match recommendations.
- **Compliance Constraint:** Match scores and explanations are designed as advisory recommendations to assist recruiters and students. The system must never be configured to automatically reject or eliminate applicants without human review.

---

## 4. Phase 2 Technical Handover Roadmap

### 4.1 Production Vector Database Integration (pgvector)
- **Objective:** Enable sub-second k-NN nearest-neighbor similarity search across tens of thousands of active job vacancies.
- **Implementation Steps:**
  1. Enable the `vector` extension in the PostgreSQL database (`CREATE EXTENSION IF NOT EXISTS vector;`).
  2. Add an `embedding vector(768)` or `vector(1536)` column to the `jobs` and `cv_profiles` tables.
  3. Create an HNSW (`hierarchical navigable small world`) index on the vector columns for fast cosine similarity queries (`<=>`).
  4. Update the NestJS backend to query matches directly via SQL vector operations before calling the AI scoring service for detailed breakdown.

### 4.2 Live Transformer Embeddings Integration
- **Objective:** Replace feature-hashing embeddings with real deep learning embeddings.
- **Candidate Models:**
  - **Cloud:** Google Cloud Vertex AI / Gemini API (`text-embedding-004`, 768 dimensions).
  - **Self-Hosted:** Ollama (`nomic-embed-text` or `bge-large-en-v1.5`) running on private GPU nodes for data sovereignty and zero per-token cost.
- **Configuration Switch:** Controlled via `AI_PROVIDER=gemini` or `AI_PROVIDER=ollama` environment variables in `services/ai/app/config.py`.

### 4.3 Generative Feedback & Upskilling Recommendations
- **Gap Bridging:** For candidates with moderate or low matches, prompt generative LLMs to synthesize targeted upskilling recommendations:
  - Suggest specific online courses, projects, or certifications to acquire missing required skills.
  - Provide constructive feedback on CV phrasing to improve clarity and section structure.

---

## 5. Verification Checklist for Maintainers

When deploying updates or extending the AI service, verify:
- [x] All unit and integration tests pass: `pnpm ai:test` (78+ passing tests).
- [x] Ruff lint and code style pass: `pnpm ai:lint` (0 warnings).
- [x] Advisory guardrail is preserved: `res.advisory_only === true` across all matching endpoints.
- [x] Correlation IDs propagate from incoming request headers down to service responses.
- [x] Safe error handlers return structured JSON with domain error codes rather than unhandled 500 stack traces.
