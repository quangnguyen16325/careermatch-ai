import json
from pathlib import Path

from scripts.evaluate_mock import evaluate, extraction_counts


def test_metric_counts_include_both_missed_and_spurious_labels():
    assert extraction_counts({"python", "docker"}, {"python", "redis"}) == {
        "true_positive": 1, "false_positive": 1, "false_negative": 1,
    }


def test_checked_in_evidence_is_reproducible_from_versioned_fixtures():
    artifact = Path(__file__).resolve().parents[3] / "docs/testing/ai-mock-evaluation.json"
    actual = evaluate()
    assert actual == json.loads(artifact.read_text())
    assert actual["sample_count"] == len(actual["extraction_cases"]) == 10
    assert len(actual["matching_cases"]) == 3
