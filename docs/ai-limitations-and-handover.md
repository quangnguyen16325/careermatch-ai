# AI limitations and engineering handover

Updated 2026-11-27.

## Actual provider boundaries

- CV extraction supports configured `LLM_PROVIDER=mock` or `gemini`; real Gemini
  processing additionally requires model/key configuration, external processing
  opt-in and request consent. See `.env.example` and the real-provider runbook.
- The embeddings and similarity endpoints always use local
  `mock-embedding-v1`. Changing the CV provider does not change embeddings.
  Unsupported embedding model names return 422.
- Embeddings use position-weighted SHA-256 token hashing and L2 normalization,
  **384 dimensions by default** (request range 16–3072). Similarity responses
  identify the embedding model and dimension count alongside the cosine engine version.
- `MATCH_SEMANTIC_PERCENT` accepts an integer from 0 to 100 (default 40).
  Skill coverage receives the remaining percentage. The hybrid explanation
  records both weights so clients can reproduce the composite score. The default
  engine identifier is `hybrid-v1`. Custom percentages use `hybrid-v1-s<N>`
  so consumers can distinguish scoring configurations.
- Hybrid matching is opt-in; existing callers keep rule-based matching. The
  backend remains the system of record. An end-to-end backend/UI switch to
  hybrid ranking is separate work and is not completed by these endpoints.

## Limitations

Feature hashing measures token overlap and collisions, not learned semantics.
The similarity formula maps cosine zero to 0.5; scores are not probabilities.
Blank text has no semantic evidence. An empty required-skills set preserves the
existing zero-score rule. Responses do not make hiring decisions.

Mock extraction uses `KNOWN_SKILLS` and a curated alias list. NodeJS, Postgres,
psql, ReactJS, React.js and RESTful APIs resolve to canonical skill names.
Gemini uses the same aliases after validating each evidence excerpt against the
source and contact-minimized text. The first grounded alias supplies the returned
evidence and confidence. Custom skills keep their normalized names.
Mock extraction uses the first matching source spelling for its evidence. It does not prove real-provider
quality, resist all prompt attacks, normalize every Unicode obfuscation, or
understand negation/context. PDF/DOCX parsing lacks OCR and can interleave text
in multi-column CVs. Resource and error behavior are defined by the parser and
provider regression tests; inspect their configuration before changing limits.

Only `/v1/matches/calculate` returns the full advisory match response;
`/v1/matches/semantic` returns a standalone similarity value. Successful analysis, embedding and match responses echo the validated
correlation header, then fall back to the body ID or a generated UUID v4.

## Evidence and remaining work

See `testing/ai-evaluation-and-quality-report.md` and the generated
`testing/ai-mock-evaluation.json`. These measure 10 synthetic mock cases, not
production accuracy. Regenerate from `services/ai` with:

```sh
.venv/bin/python -m scripts.evaluate_mock > ../../docs/testing/ai-mock-evaluation.json
.venv/bin/pytest -q
.venv/bin/ruff check app tests scripts
```

Before calling real AI evaluation complete, configure the real provider and
measure a separately reviewed held-out corpus. CM-106 and CM-111 remain subject
to their own acceptance criteria. Planned follow-ups include learned embeddings,
backend hybrid-ranking integration, pgvector retrieval and OCR. Ollama is a
future option; it is not a supported provider configuration today.
