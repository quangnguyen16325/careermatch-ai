"""Regression test suite for reproducible demo personas and advisory bounds.

Validates benchmark candidate personas (Alex Nguyen, Bao Le, Sarah Miller) against
target backend roles, verifying expected scoring tiers, missing skills explanations,
and non-automated advisory invariants as specified in task #112.
"""

from fastapi.testclient import TestClient

from app.main import app
from app.schemas import MatchRequest
from app.services import analyze_cv, calculate_match
from tests.fixtures.fixtures_loader import load_demo_personas


def test_demo_personas_cv_extraction() -> None:
    """Verify that candidate skills are accurately and deterministically extracted."""
    personas = load_demo_personas()
    assert len(personas) == 3

    alex = next(p for p in personas if p["id"] == "persona_alex_nguyen")
    bao = next(p for p in personas if p["id"] == "persona_bao_le")
    sarah = next(p for p in personas if p["id"] == "persona_sarah_miller")

    alex_analysis = analyze_cv(alex["cv_text"], provider="mock")
    alex_skills = sorted(s.name for s in alex_analysis.skills)
    assert alex_skills == alex["expected_skills"]

    bao_analysis = analyze_cv(bao["cv_text"], provider="mock")
    bao_skills = sorted(s.name for s in bao_analysis.skills)
    assert bao_skills == bao["expected_skills"]

    sarah_analysis = analyze_cv(sarah["cv_text"], provider="mock")
    sarah_skills = sorted(s.name for s in sarah_analysis.skills)
    assert sarah_skills == sarah["expected_skills"]


def test_alex_nguyen_strong_match_tier() -> None:
    """Alex Nguyen should score high match (>= 85%) with zero missing required skills."""
    personas = load_demo_personas()
    alex = next(p for p in personas if p["id"] == "persona_alex_nguyen")

    req = MatchRequest(
        student_skills=alex["expected_skills"],
        required_skills=alex["required_skills"],
        preferred_skills=alex["preferred_skills"],
        include_semantic=True,
        student_experience=alex["student_experience"],
        job_description=alex["job_description"],
    )
    res = calculate_match(req)

    assert res.score >= alex["min_composite_score"]
    assert res.missing_skills == []
    assert res.engine_version == "hybrid-v1"
    assert res.advisory_only is True
    assert "Missing required skills: none" in res.explanation


def test_bao_le_moderate_match_tier() -> None:
    """Bao Le should score moderate match with explicit missing required skills."""
    personas = load_demo_personas()
    bao = next(p for p in personas if p["id"] == "persona_bao_le")

    req = MatchRequest(
        student_skills=bao["expected_skills"],
        required_skills=bao["required_skills"],
        preferred_skills=bao["preferred_skills"],
        include_semantic=True,
        student_experience=bao["student_experience"],
        job_description=bao["job_description"],
    )
    res = calculate_match(req)

    assert bao["min_composite_score"] <= res.score <= bao["max_composite_score"]
    assert "docker" in res.missing_skills
    assert "postgresql" in res.missing_skills
    assert res.engine_version == "hybrid-v1"
    assert res.advisory_only is True


def test_sarah_miller_gap_candidate_tier() -> None:
    """Sarah Miller should score low match (<= 20%) without crashing."""
    personas = load_demo_personas()
    sarah = next(p for p in personas if p["id"] == "persona_sarah_miller")

    req = MatchRequest(
        student_skills=sarah["expected_skills"],
        required_skills=sarah["required_skills"],
        preferred_skills=sarah["preferred_skills"],
        include_semantic=True,
        student_experience=sarah["student_experience"],
        job_description=sarah["job_description"],
    )
    res = calculate_match(req)

    assert res.score <= sarah["max_composite_score"]
    assert len(res.missing_skills) == len(sarah["required_skills"])
    assert res.advisory_only is True


def test_demo_personas_via_api_client() -> None:
    """Verify HTTP match endpoint matches calculation and validates response payload."""
    personas = load_demo_personas()
    alex = next(p for p in personas if p["id"] == "persona_alex_nguyen")

    payload = {
        "student_skills": alex["expected_skills"],
        "required_skills": alex["required_skills"],
        "preferred_skills": alex["preferred_skills"],
        "include_semantic": True,
        "student_experience": alex["student_experience"],
        "job_description": alex["job_description"],
    }

    with TestClient(app) as client:
        response = client.post("/v1/matches/calculate", json=payload)

    assert response.status_code == 200
    data = response.json()
    assert data["advisory_only"] is True
    assert data["score"] >= alex["min_composite_score"]
    assert data["engine_version"] == "hybrid-v1"
    assert data["missing_skills"] == []
