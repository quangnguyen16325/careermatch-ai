from fastapi.testclient import TestClient

from app.main import app
from app.schemas import CvAnalysisResponse, MatchResponse
from tests.fixtures import load_mock_responses

client = TestClient(app)


def test_mock_responses_fixture_compliance():
    fixtures = load_mock_responses()
    assert "success_cv_analysis" in fixtures
    assert "timeout_error" in fixtures
    assert "provider_failure_error" in fixtures
    assert "invalid_output_error" in fixtures
    assert "unreadable_cv_response" in fixtures
    assert "success_match" in fixtures
    assert "zero_match" in fixtures

    # Validate against Pydantic models
    success_cv = CvAnalysisResponse.model_validate(fixtures["success_cv_analysis"])
    assert success_cv.provider == "mock"
    assert success_cv.model == "mock-keyword"
    assert len(success_cv.skills) == 2

    unreadable_cv = CvAnalysisResponse.model_validate(fixtures["unreadable_cv_response"])
    assert unreadable_cv.error_code == "CV_TEXT_UNREADABLE"

    success_match = MatchResponse.model_validate(fixtures["success_match"])
    assert success_match.score == 90.0
    assert success_match.advisory_only is True

    zero_match = MatchResponse.model_validate(fixtures["zero_match"])
    assert zero_match.score == 0.0


def test_simulate_timeout_cv_analysis():
    # Via simulate_failure enum
    resp1 = client.post(
        "/v1/cv/analyze",
        json={"text": "Regular CV text", "simulate_failure": "AI_TIMEOUT"},
    )
    assert resp1.status_code == 504
    assert "AI_TIMEOUT" in resp1.json()["detail"]

    # Via magic trigger string
    resp2 = client.post(
        "/v1/cv/analyze",
        json={"text": "CV with __SIMULATE_TIMEOUT__ embedded"},
    )
    assert resp2.status_code == 504


def test_simulate_provider_failure_cv_analysis():
    # Via simulate_failure enum
    resp1 = client.post(
        "/v1/cv/analyze",
        json={"text": "Regular CV text", "simulate_failure": "AI_UNAVAILABLE"},
    )
    assert resp1.status_code == 503
    assert "AI_UNAVAILABLE" in resp1.json()["detail"]

    # Via magic trigger string
    resp2 = client.post(
        "/v1/cv/analyze",
        json={"text": "CV with __SIMULATE_PROVIDER_FAILURE__ embedded"},
    )
    assert resp2.status_code == 503


def test_simulate_invalid_output_cv_analysis():
    # Via simulate_failure enum
    resp1 = client.post(
        "/v1/cv/analyze",
        json={"text": "Regular CV text", "simulate_failure": "AI_INVALID_RESPONSE"},
    )
    assert resp1.status_code == 502
    assert "AI_INVALID_RESPONSE" in resp1.json()["detail"]

    # Via magic trigger string
    resp2 = client.post(
        "/v1/cv/analyze",
        json={"text": "CV with __SIMULATE_INVALID_OUTPUT__ embedded"},
    )
    assert resp2.status_code == 502


def test_simulate_unreadable_cv_analysis():
    # Via simulate_failure enum
    resp1 = client.post(
        "/v1/cv/analyze",
        json={"text": "Some text", "simulate_failure": "CV_TEXT_UNREADABLE"},
    )
    assert resp1.status_code == 200
    assert resp1.json()["error_code"] == "CV_TEXT_UNREADABLE"
    assert resp1.json()["skills"] == []

    # Via magic trigger string
    resp2 = client.post(
        "/v1/cv/analyze",
        json={"text": "Corrupted __SIMULATE_UNREADABLE__ content"},
    )
    assert resp2.status_code == 200
    assert resp2.json()["error_code"] == "CV_TEXT_UNREADABLE"


def test_simulate_failures_matching_engine():
    # Timeout
    resp_timeout = client.post(
        "/v1/matches/calculate",
        json={
            "student_skills": ["Python"],
            "required_skills": ["Python"],
            "simulate_failure": "AI_TIMEOUT",
        },
    )
    assert resp_timeout.status_code == 504

    # Provider failure
    resp_unavail = client.post(
        "/v1/matches/calculate",
        json={
            "student_skills": ["__SIMULATE_PROVIDER_FAILURE__"],
            "required_skills": ["Python"],
        },
    )
    assert resp_unavail.status_code == 503

    # Invalid response
    resp_invalid = client.post(
        "/v1/matches/calculate",
        json={
            "student_skills": ["Python"],
            "required_skills": ["__SIMULATE_INVALID_OUTPUT__"],
        },
    )
    assert resp_invalid.status_code == 502
