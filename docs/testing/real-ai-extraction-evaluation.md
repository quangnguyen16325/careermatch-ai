# Real-provider extraction quality evaluation

Supports CM-111 and NFR-Q01/Q02/Q04. This delivery provides the measurement tool;
it does not establish a successful live evaluation or complete final AI acceptance.

## What is ready

`services/ai/evaluation/extraction-v1.json` contains 12 deliberately synthetic CV
texts, proposed splits of 8 development and 4 held-out cases, canonical skill
labels and source evidence. Cases include English/Vietnamese, aliases, sparse
input, non-tech content, negated/aspirational skills and instruction-like text.
No real student documents, account identifiers or contact details are included.

**All labels are drafts.** Two actual team members must independently review the
skill names and supporting excerpts, reconcile differences, freeze the split,
and record their own reviewer IDs before changing `annotation_status` to
`reviewed`. Do not invent approval or tune the prompt against held-out cases.
Updating annotations changes the manifest hash; retain the reviewed version
with its commit. These small synthetic cases do not establish generalization.

The alias map is versioned and intentionally limited. Unknown predictions count
as false positives; they are not silently removed to improve precision.

## No-network rehearsal

From `services/ai`, using the existing Python 3.12+ virtual environment:

```sh
.venv/bin/python -m scripts.evaluate_real_quality \
  --dry-run --output ../../artifacts/real-ai-quality-plan.json
```

This does not load credentials or call a provider. It records a plan for exactly
3 repetitions of 12 cases: **36 calls**, no measured metrics, and quality=false.
The ignored `artifacts/` directory is local evidence; it is not pushed to Git.

## Explicit live execution

First review the annotations and follow [provider setup](../ai-provider-integration.md)
to configure the private `.env.demo`: explicit Gemini provider, model, key and
external-processing opt-in. Do not regenerate database/session secrets or paste
keys into chat, reports or Git. Review account quota before authorizing the run.

```sh
.venv/bin/python -m scripts.evaluate_real_quality \
  --env-file ../../.env.demo --allow-live --max-calls 36 \
  --output ../../artifacts/real-ai-quality.json
```

The explicit flag and budget authorize only this fixed synthetic corpus. There
is no arbitrary CV input option or mock fallback. The runner uses one call at a
time and forces automatic retries off, even if runtime settings allow retries.
It aborts on the first provider failure, marks remaining cases not_run, and keeps
missed labels in metric denominators. A second invocation is a new budgeted run;
it does not silently resume or repeat failed paid calls.

## Report interpretation

The report stores UTC time, code revision/dirty flag, dataset/version/hash,
runner/prompt/schema hashes, actual provider/model versions and effective limits.
It contains per-case TP/FP/FN and failures, each run's micro metrics, proposed
held-out/development splits per run, pooled metrics and nearest-rank p95 latency.
It excludes CV text, supporting excerpts, raw responses, predicted free text,
API keys and correlation IDs. The output is atomically replaced with owner-only
permissions; failed preflight overwrites an old success with a failed report.

For micro scores, sum TP/FP/FN across cases before computing precision and recall;
F1 is their harmonic mean. Failures are never discarded. NFR-Q02 targets are
precision >=0.85, recall >=0.80 and F1 >=0.82. Every run and each run/split must
meet them, with no failed or skipped calls and reviewed annotations. Offline
tests and draft annotations cannot produce quality_passed=true. Report variation
across all three runs; do not pick only the best run.

Exit 0 means a dry-run plan was saved, or reviewed live extraction met the
specified thresholds. Exit 1 means not passed/incomplete; inspect the report's
execution mode, completed flag, annotation status, failures and counts. Always
check the exit code and timestamp; no report is valid merely because a file exists.
Argument parsing errors occur before a run, so an old report may still exist.

`final_ai_acceptance` remains false: this tool evaluates skill extraction only.
It does not evaluate PDF/DOCX parsing quality, job ranking, nDCG@5, fairness or
production suitability. Existing parser/provider failure tests remain separate;
NFR-Q03's 8 jobs and 24 human relevance judgments still need their own evidence.
CM-111 and CM-106 stay open pending actual provider execution and acceptance.
