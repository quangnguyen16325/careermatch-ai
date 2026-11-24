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

The checked-in JSON records fixture SHA-256 hashes, model identities, every
expected/predicted skill list, TP/FP/FN counts and exact matching output. It uses
3 demo personas, 3 incomplete profiles and 2 adversarial examples from
`tests/fixtures/demo_personas.json` and `edge_case_fixtures.json`.

## Measured extraction results

Across 8 synthetic examples: TP=16, FP=0, FN=0. Micro precision is
TP/(TP+FP), recall is TP/(TP+FN), and F1 is their harmonic mean. All three equal
1.0 **on this corpus only**. No statistical confidence, production accuracy or
real Gemini quality is inferred.

## Reproduced matching results

Matching uses fixture-labeled skills, not a live model's extracted skills:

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
- The match response keeps `advisory_only=true`; the standalone similarity
  response is only a numeric similarity result, not a hiring recommendation.
- Mock prompt-injection cases exercise keyword extraction only. They do not
  prove prompt-injection resistance of Gemini.
- The Unicode fixture places zero-width spaces *between* words; it does not
  prove normalization of obfuscated words or homoglyphs.

## Still required for real AI acceptance

Configure an approved real provider/model and explicit processing consent; run
versioned, consented or synthetic held-out CVs with human-reviewed labels.
Record actual model/prompt identity, outputs, failures, latency and computed
precision/recall/F1. Real AI evaluation task CM-111 remains open until that
separate evidence exists. Passing automated regression tests is insufficient.
