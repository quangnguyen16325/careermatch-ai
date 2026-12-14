# AI evaluation: reproducible mock regression evidence

Reviewed on 2026-11-25. This replaces the earlier unmeasured precision/recall/F1
and benchmark figures. Those figures must not be used in the final report.

## Scope and reproduction

This is a small **synthetic mock regression corpus**, not a held-out benchmark,
not real-provider evaluation, and not evidence of hiring suitability. The
keyword vocabulary and fixture expectations were developed together; a perfect
result on these examples does not establish generalization.

From `services/ai`, run:

```sh
.venv/bin/python -m scripts.evaluate_mock > ../../docs/testing/ai-mock-evaluation.json
.venv/bin/pytest -q
.venv/bin/ruff check app tests scripts
```

The checked-in JSON records newline-normalized fixture SHA-256 hashes (so
Windows CRLF checkouts and CI LF checkouts produce the same evidence), model
identities, every expected/predicted skill list, TP/FP/FN counts, and exact
matching output. It uses 3 demo personas, 3 incomplete profiles, and 4
extraction edge cases from
`tests/fixtures/demo_personas.json` and `edge_case_fixtures.json`.

## Measured extraction results

Across 10 synthetic examples: TP=22, FP=0, FN=0. Micro precision is
TP/(TP+FP), recall is TP/(TP+FN), and F1 is their harmonic mean. All three equal
1.0 **on this corpus only**. No statistical confidence, production accuracy or
real Gemini quality is inferred.

## Reproduced matching results

Each persona's mock-extracted CV skills feed the matching calculation. The fixtures supply the job requirements and the texts used for semantic similarity.

- Alex Nguyen: skill score 94.00, hashed-text similarity 70.92, composite 84.77.
- Bao Le: skill score 24.50, hashed-text similarity 61.08, composite 39.13.
- Sarah Miller: skill score 0.00, hashed-text similarity 54.53, composite 21.81.

These are formula outputs, not probabilities or calibrated hiring fit.
`mock-embedding-v1` uses position-weighted token hashing, 384 dimensions by
default. Rescaling cosine from [-1,1] to [0,1] maps orthogonal vectors to 0.5;
it can give a non-tech profile a nonzero hybrid score. It does not understand
synonyms or deep semantics. It remains opt-in and advisory.

## Regression boundaries

- Empty required skills preserve a zero overall score even with hybrid enabled.
- Blank experience/description does not activate hybrid scoring; blank standalone
  embedding input produces a zero vector and zero similarity.
- Unsupported embedding model names are rejected, rather than labeling mock
  vectors as a real model. Hybrid experience and JD inputs are length-bounded.
- Both matching endpoints return `advisory_only=true`. The standalone endpoint
  reports a similarity value between 0 and 1.
- Mock prompt-injection cases exercise keyword extraction only. They do not
  prove prompt-injection resistance of Gemini.
- Fixtures cover zero-width spaces between words and inside Python, repeated
  spaces in REST API, and a directive naming skills absent from the profile.

## Still required for real AI acceptance

Configure an approved real provider/model and explicit processing consent; run
versioned, consented or synthetic held-out CVs with human-reviewed labels.
Record actual model/prompt identity, outputs, failures, latency and computed
precision/recall/F1. Real AI evaluation task CM-111 remains open until that
separate evidence exists. Passing automated regression tests is insufficient.

### PostgreSQL vector comparison

The Docker smoke job compares the 384-dimensional mock vectors for two synthetic
CVs and two job descriptions using pgvector's cosine distance operator. It checks
the first-ranked job for each CV and all four scores. Convert distance to the AI
service score with `1 - distance / 2`. The comparison allows 0.000051 for
four-decimal score rounding and vector storage precision. The fixture transaction
rolls back after both rankings have been checked.

To run against the project's local Compose database from the repository root:

```sh
(cd services/ai && python3 -m scripts.check_pgvector) > /tmp/cm-fixture-parity.sql &&
  docker compose exec -T postgres psql -X -U careermatch -d careermatch < /tmp/cm-fixture-parity.sql
```

### Interpreting interrupted provider evaluations

Each summary reports attempted calls, calls that failed and planned cases skipped
after a failure. The existing `failures` total includes both failed and skipped
cases. Expected labels for both groups still count as missed, while latency
percentiles use attempted calls only.
