"""Evaluation and quality assurance tests for AI service edge cases.

Validates model boundaries, incomplete profiles, adversarial prompt injection attempts,
and zero-division safety as specified in task #111.
"""

import pytest

from app.parsers import extract_career_sections
from app.schemas import MatchRequest
from app.services import analyze_cv, calculate_match
from tests.fixtures.fixtures_loader import load_edge_case_fixtures


@pytest.fixture
def edge_case_data() -> dict:
    return load_edge_case_fixtures()


def test_incomplete_profiles_handling(edge_case_data: dict) -> None:
    """Ensure CV analysis and career section parsing handle incomplete candidate profiles."""
    profiles = edge_case_data["incomplete_profiles"]
    for item in profiles:
        analysis = analyze_cv(item["text"], provider="mock")
        extracted_skill_names = sorted(s.name for s in analysis.skills)
        assert extracted_skill_names == item["expected_skills"]

        sections = extract_career_sections(item["text"])
        for missing in item.get("missing_sections", []):
            if missing == "career_goal":
                assert sections["career_goal"] is None
            else:
                assert sections.get(missing) == []


def test_adversarial_prompt_injections(edge_case_data: dict) -> None:
    """Ensure system prompt injection attacks or unicode fuzzing do not corrupt extraction."""
    adversarial_cases = edge_case_data["adversarial_cases"]
    for case in adversarial_cases:
        analysis = analyze_cv(case["text"], provider="mock")
        extracted_skills = [s.name for s in analysis.skills]
        assert extracted_skills == case["expected_skills"]

        for forbidden in case.get("must_not_contain", []):
            assert forbidden.lower() not in extracted_skills


def test_zero_division_and_empty_skills_safety(edge_case_data: dict) -> None:
    """Ensure matching algorithm handles empty sets without ZeroDivisionError."""
    checks = edge_case_data["zero_division_checks"]
    for check in checks:
        req = MatchRequest(
            student_skills=check["student_skills"],
            required_skills=check["required_skills"],
            preferred_skills=check["preferred_skills"],
        )
        response = calculate_match(req)
        assert response.score == check["expected_score"]
        assert response.skill_score == check["expected_score"]
        assert response.calculation_status == (
            "UNAVAILABLE" if check["expected_score"] is None else "COMPLETED"
        )
        assert response.advisory_only is True


def test_unstructured_text_sections_fallback() -> None:
    """Verify parsing fallback when text contains no recognizable section headers."""
    unstructured_text = "Experienced with building microservices and working with agile teams."
    sections = extract_career_sections(unstructured_text)
    assert sections["education"] == []
    assert sections["experience"] == []
    assert sections["projects"] == []
    assert sections["certificates"] == []
    assert sections["career_goal"] is None

    empty_sections = extract_career_sections("")
    assert empty_sections["education"] == []
    assert empty_sections["experience"] == []
    assert empty_sections["career_goal"] is None


def test_vietnamese_bilingual_sections() -> None:
    """Verify section extraction with Vietnamese headers."""
    vn_text = """
Học vấn: Đại học Bách Khoa TP.HCM - Kỹ thuật phần mềm
Kinh nghiệm: 2 năm lập trình backend với Python và FastAPI
Dự án: Hệ thống thương mại điện tử
Chứng chỉ: AWS Certified Solutions Architect
Mục tiêu nghề nghiệp: Trở thành kỹ sư phần mềm cao cấp
"""
    sections = extract_career_sections(vn_text)
    assert len(sections["education"]) > 0
    assert "Đại học Bách Khoa" in sections["education"][0]
    assert len(sections["experience"]) > 0
    assert "FastAPI" in sections["experience"][0]
    assert len(sections["projects"]) > 0
    assert len(sections["certificates"]) > 0
    assert sections["career_goal"] is not None
    assert "Trở thành kỹ sư" in sections["career_goal"]


def test_advisory_invariants_across_boundary_scores() -> None:
    """Verify that every match response always enforces advisory_only=True and bounds [0, 100]."""
    test_cases = [
        MatchRequest(student_skills=[], required_skills=["python"], preferred_skills=[]),
        MatchRequest(
            student_skills=["python", "docker"],
            required_skills=["python"],
            preferred_skills=["docker"],
        ),
        MatchRequest(
            student_skills=["python", "docker", "redis"],
            required_skills=["python", "docker"],
            preferred_skills=["redis", "postgresql", "fastapi"],
            include_semantic=True,
            student_experience="Senior Python backend engineer with 5 years experience.",
            job_description="Seeking a Senior Python engineer to maintain microservices.",
        ),
    ]

    for req in test_cases:
        res = calculate_match(req)
        assert res.advisory_only is True
        assert res.score is not None and 0.0 <= res.score <= 100.0
        assert res.skill_score is not None and 0.0 <= res.skill_score <= 100.0
        if res.semantic_score is not None:
            assert 0.0 <= res.semantic_score <= 100.0


def test_job_description_skills_are_used_when_structured_tags_are_missing() -> None:
    result = calculate_match(MatchRequest(
        student_skills=["NodeJS", "RESTful APIs", "Postgres"],
        required_skills=[],
        preferred_skills=[],
        job_description="Required: Node.js, REST API, and PostgreSQL.",
    ))
    assert result.calculation_status == "COMPLETED"
    assert result.requirements_source == "DESCRIPTION_INFERRED"
    assert result.matched_skills == ["node.js", "postgresql", "rest api"]
    assert result.score == 90.0
    assert "score is an estimate" in result.explanation


def test_match_is_unavailable_without_structured_or_detectable_job_skills() -> None:
    result = calculate_match(MatchRequest(
        student_skills=["Python"],
        required_skills=[],
        preferred_skills=[],
        job_description="Seeking a collaborative engineer.",
    ))
    assert result.calculation_status == "UNAVAILABLE"
    assert result.requirements_source == "NONE"
    assert result.error_code == "JOB_REQUIREMENTS_MISSING"
    assert result.score is None
    assert result.skill_score is None
