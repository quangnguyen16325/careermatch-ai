import pytest
from pydantic import ValidationError

from app.schemas import (
    AiErrorCode,
    CvAnalysisRequest,
    CvAnalysisResponse,
    MatchRequest,
    MatchResponse,
    SkillEvidence,
)
from app.services import analyze_cv, calculate_match
from tests.fixtures import (
    load_matching_benchmarks,
    load_sample_cvs,
    load_sample_jds,
)


def test_cv_analysis_request_validation():
    # Valid text
    req = CvAnalysisRequest(text="Valid CV text with skills", correlation_id="req-1")
    assert req.text == "Valid CV text with skills"
    assert req.correlation_id == "req-1"

    # Empty text fails validation
    with pytest.raises(ValidationError):
        CvAnalysisRequest(text="")

    # Excessively long text fails validation (> 100,000 chars)
    with pytest.raises(ValidationError):
        CvAnalysisRequest(text="a" * 100_001)


def test_cv_analysis_response_schema_defaults():
    resp = CvAnalysisResponse(
        provider="mock",
        model="mock-keyword",
        model_version="mock-keyword-v1",
    )
    assert resp.skills == []
    assert resp.education == []
    assert resp.experience == []
    assert resp.projects == []
    assert resp.certificates == []
    assert resp.career_goal is None
    assert resp.error_code is None
    assert resp.correlation_id is None


def test_match_response_advisory_constraint():
    resp = MatchResponse(
        score=85.0,
        skill_score=85.0,
        matched_skills=["python"],
        missing_skills=["docker"],
        explanation="Matched 1 of 2 skills",
        engine_version="rule-based-v1",
    )
    assert resp.advisory_only is True
    assert resp.score == 85.0
    with pytest.raises(ValidationError):
        MatchResponse.model_validate(resp.model_dump() | {"advisory_only": False})


def test_ai_error_codes_enum():
    assert AiErrorCode.CV_TEXT_EMPTY == "CV_TEXT_EMPTY"
    assert AiErrorCode.CV_TEXT_UNREADABLE == "CV_TEXT_UNREADABLE"
    assert AiErrorCode.AI_TIMEOUT == "AI_TIMEOUT"
    assert AiErrorCode.AI_UNAVAILABLE == "AI_UNAVAILABLE"


def test_sample_cvs_fixture_extraction():
    cvs = load_sample_cvs()
    assert "alex_nguyen_backend_intern" in cvs
    alex = cvs["alex_nguyen_backend_intern"]

    result = analyze_cv(alex["text"], provider="mock", correlation_id="alex-eval-1")
    assert result.provider == "mock"
    assert result.model == "mock-keyword"
    assert result.model_version == "mock-keyword-v1"
    assert result.correlation_id == "alex-eval-1"

    extracted_skills = {s.name for s in result.skills}
    for expected in alex["expected_skills"]:
        assert expected in extracted_skills

    for skill in result.skills:
        assert isinstance(skill, SkillEvidence)
        assert 0.0 <= skill.confidence <= 1.0
        assert skill.evidence is not None


def test_sample_jds_fixture_loading():
    jds = load_sample_jds()
    assert "backend_intern_techcorp" in jds
    assert "frontend_dev_innovate" in jds
    assert "devops_engineer" in jds
    assert "empty_requirements_role" in jds

    backend = jds["backend_intern_techcorp"]
    assert "Node.js" in backend["required_skills"]
    assert "Docker" in backend["preferred_skills"]


def test_matching_benchmarks_regression():
    benchmarks = load_matching_benchmarks()
    assert len(benchmarks) >= 5

    for case in benchmarks:
        req = MatchRequest(
            student_skills=case["student_skills"],
            required_skills=case["required_skills"],
            preferred_skills=case["preferred_skills"],
        )
        res = calculate_match(req)

        if case.get("expected_status") == "UNAVAILABLE":
            assert res.calculation_status == "UNAVAILABLE"
            assert res.score is None
            assert res.error_code == "JOB_REQUIREMENTS_MISSING"
            assert res.missing_skills == case["expected_missing_skills"]
            continue

        assert res.calculation_status == "COMPLETED"
        assert res.score is not None
        assert case["expected_min_score"] <= res.score <= case["expected_max_score"], (
            f"Case '{case['case_id']}' score {res.score} out of bounds "
            f"[{case['expected_min_score']}, {case['expected_max_score']}]"
        )
        assert res.missing_skills == case["expected_missing_skills"], (
            f"Case '{case['case_id']}' missing skills mismatch"
        )
        assert res.advisory_only is True
        assert res.engine_version == "rule-based-v1"
        assert res.explanation != ""


def test_catalog_aliases_return_one_skill_with_source_evidence():
    cv = load_sample_cvs()["catalog_aliases"]
    result = analyze_cv(cv["text"], provider="mock")
    assert [item.name for item in result.skills] == cv["expected_skills"]
    expected_evidence = ["NodeJS", "psql", "ReactJS", "RESTful APIs"]
    assert [item.evidence for item in result.skills] == expected_evidence
    assert not analyze_cv("reactjsnative, PostgresTool, graph node", provider="mock").skills


def test_job_aliases_share_one_required_skill_and_explain_the_gap():
    job = load_sample_jds()["catalog_aliases"]
    result = calculate_match(MatchRequest(
        student_skills=["nodejs", "PSQL", "RESTful APIs", "ReactJS"],
        required_skills=job["required_skills"], preferred_skills=job["preferred_skills"],
    ))
    assert result.matched_skills == ["node.js", "postgresql", "react", "rest api"]
    assert result.missing_skills == ["git"]
    assert result.score == 69.5
    assert "3 of 4 required skills" in result.explanation
