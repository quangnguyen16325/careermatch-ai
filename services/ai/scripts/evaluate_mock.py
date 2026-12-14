"""Reproduce small synthetic mock-regression metrics; never a live AI benchmark.

Run from services/ai: .venv/bin/python -m scripts.evaluate_mock > output.json
"""
import hashlib
import json
from pathlib import Path

from app.schemas import MatchRequest
from app.services import analyze_cv, calculate_match

FIXTURES = Path(__file__).resolve().parents[1] / "tests" / "fixtures"


def extraction_counts(expected: set[str], predicted: set[str]) -> dict[str, int]:
    return {
        "true_positive": len(expected & predicted),
        "false_positive": len(predicted - expected),
        "false_negative": len(expected - predicted),
    }


def fixture_sha256(data: bytes) -> str:
    return hashlib.sha256(data.replace(b"\r\n", b"\n")).hexdigest()


def evaluate() -> dict:
    names = ["demo_personas.json", "edge_case_fixtures.json"]
    raw = {name: (FIXTURES / name).read_bytes() for name in names}
    personas = json.loads(raw[names[0]])["personas"]
    edge = json.loads(raw[names[1]])
    cases = [{"id": p["id"], "text": p["cv_text"],
              "expected_skills": p["expected_skills"]} for p in personas]
    cases += edge["incomplete_profiles"] + edge["adversarial_cases"]
    results = []
    extracted_by_case = {}
    totals = {"true_positive": 0, "false_positive": 0, "false_negative": 0}
    for case in cases:
        predicted = {s.name for s in analyze_cv(case["text"], provider="mock").skills}
        extracted_by_case[case["id"]] = sorted(predicted)
        counts = extraction_counts(set(case["expected_skills"]), predicted)
        for key, value in counts.items():
            totals[key] += value
        results.append({"id": case["id"], "expected": case["expected_skills"],
                        "predicted": sorted(predicted), **counts})
    tp, fp, fn = totals.values()
    precision = tp / (tp + fp) if tp + fp else 0.0
    recall = tp / (tp + fn) if tp + fn else 0.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
    matches = []
    for p in personas:
        result = calculate_match(MatchRequest(
            student_skills=extracted_by_case[p["id"]], required_skills=p["required_skills"],
            preferred_skills=p["preferred_skills"], include_semantic=True,
            student_experience=p["student_experience"], job_description=p["job_description"],
        ))
        matches.append({"id": p["id"], **result.model_dump(exclude={"correlation_id"})})
    return {
        "scope": "Synthetic mock regression only; not live AI quality or hiring suitability",
        "provider": "mock", "extraction_model": "mock-keyword",
        "matching_input": "skills extracted from each synthetic CV",
        "embedding_model": "mock-embedding-v1", "averaging": "micro",
        "fixtures_sha256": {name: fixture_sha256(data) for name, data in raw.items()},
        "sample_count": len(cases), "counts": totals,
        "metrics": {"precision": precision, "recall": recall, "f1": f1},
        "extraction_cases": results, "matching_cases": matches,
    }


if __name__ == "__main__":
    print(json.dumps(evaluate(), indent=2, ensure_ascii=False))
