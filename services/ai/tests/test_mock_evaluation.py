import json
from pathlib import Path

from scripts.evaluate_mock import evaluate, extraction_counts, fixture_sha256


def test_metric_counts_include_both_missed_and_spurious_labels():
    assert extraction_counts({"python", "docker"}, {"python", "redis"}) == {
        "true_positive": 1, "false_positive": 1, "false_negative": 1,
    }


def test_fixture_hash_is_stable_across_windows_line_endings():
    assert fixture_sha256(b"first\nsecond\n") == fixture_sha256(b"first\r\nsecond\r\n")


def test_checked_in_evidence_is_reproducible_from_versioned_fixtures():
    artifact = Path(__file__).resolve().parents[3] / "docs/testing/ai-mock-evaluation.json"
    actual = evaluate()
    assert actual == json.loads(artifact.read_text())
    assert actual["sample_count"] == len(actual["extraction_cases"]) == 10
    assert len(actual["matching_cases"]) == 3


def test_extraction_regressions_reach_the_reported_match_scores(monkeypatch):
    from scripts import evaluate_mock

    analyze = evaluate_mock.analyze_cv

    def without_skills(text, provider):
        return analyze(text, provider).model_copy(update={"skills": []})

    monkeypatch.setattr(evaluate_mock, "analyze_cv", without_skills)
    report = evaluate_mock.evaluate()
    assert report["counts"]["false_negative"] > 0
    assert all(row["skill_score"] == 0 and not row["matched_skills"]
               for row in report["matching_cases"])
