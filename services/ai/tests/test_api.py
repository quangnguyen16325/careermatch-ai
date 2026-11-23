from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_match_is_explainable_and_advisory() -> None:
    response = client.post(
        "/v1/matches/calculate",
        json={
            "student_skills": ["Node.js", "PostgreSQL", "Git"],
            "required_skills": ["Node.js", "PostgreSQL", "Git", "Docker"],
        },
    )
    payload = response.json()
    assert response.status_code == 200
    assert payload["score"] == 67.5
    assert payload["skill_score"] == 67.5
    assert payload["missing_skills"] == ["docker"]
    assert payload["engine_version"] == "rule-based-v1"
    assert payload["advisory_only"] is True


def test_cv_analysis_returns_versioned_metadata() -> None:
    response = client.post(
        "/v1/cv/analyze",
        json={"text": "Proficient in Python, Docker and Git", "correlation_id": "corr-test-01"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["provider"] == "mock"
    assert data["model"] == "mock-keyword"
    assert data["model_version"] == "mock-keyword-v1"
    assert data["correlation_id"] == "corr-test-01"
    skill_names = {s["name"] for s in data["skills"]}
    assert {"python", "docker", "git"}.issubset(skill_names)
