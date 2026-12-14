import asyncio
import json

import httpx
import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.advisor import (
    CareerAdvisor,
    CvReviewRequest,
    ImprovementContext,
    JobFitAdviceRequest,
)
from app.config import Settings
from app.main import app, get_career_advisor, settings
from app.provider import ProviderFailure


def groq_config(**extra):
    values = {
        "llm_provider": "groq",
        "llm_api_key": SecretStr("synthetic-groq-key"),
        "llm_model": "openai/gpt-oss-20b",
        "llm_allow_external": True,
    }
    return Settings(_env_file=None, **(values | extra))


def test_mock_cv_review_and_job_fit_endpoints():
    with TestClient(app) as client:
        review = client.post(
            "/v1/advisor/cv-review",
            json={
                "skills": ["TypeScript", "React", "Node.js", "PostgreSQL"],
                "education": ["BSc CS"],
                "projects": ["CareerMatch AI"],
                "experience": [],
                "certificates": [],
                "career_goal": "Backend Intern",
                "consent_to_external_processing": False,
            },
        )
        assert review.status_code == 200
        body = review.json()
        assert body["provider"] == "mock"
        assert body["advisory_only"] is True
        assert 0 <= body["readiness_score"] <= 100
        assert body["recommended_roles"]

        fit = client.post(
            "/v1/advisor/job-fit",
            json={
                "student_skills": ["TypeScript", "React"],
                "job_title": "Frontend Intern",
                "job_description": "Build accessible React apps with TypeScript and Tailwind.",
                "required_skills": ["TypeScript", "React", "Tailwind CSS"],
                "preferred_skills": ["Docker"],
                "matched_skills": ["TypeScript", "React"],
                "missing_skills": ["Tailwind CSS"],
                "match_score": 60.0,
                "consent_to_external_processing": False,
            },
        )
        assert fit.status_code == 200
        fit_body = fit.json()
        assert fit_body["provider"] == "mock"
        assert fit_body["advisory_only"] is True
        assert fit_body["action_plan"]

        improvement_context = {
            "student": {
                "full_name": "Jane Doe",
                "confirmed_skills": ["Node.js", "PostgreSQL"],
                "projects": [
                    {
                        "source_id": "profile-0",
                        "source": "PROFILE",
                        "title": "Inventory API",
                        "description": "Built REST endpoints with Node.js and PostgreSQL.",
                        "technologies": ["Node.js", "PostgreSQL"],
                    }
                ],
            },
            "submitted_cv": {
                "skills": ["Node.js", "PostgreSQL"],
                "projects": ["Inventory API: built REST endpoints."],
            },
            "job": {
                "title": "Backend Developer",
                "required_skills": ["Node.js", "PostgreSQL"],
            },
        }
        for path, key in [
            ("/v1/advisor/improvement/cv-preview", "project_order"),
            ("/v1/advisor/improvement/star-examples", "examples"),
            ("/v1/advisor/improvement/cover-letter", "content"),
        ]:
            generated = client.post(path, json=improvement_context)
            assert generated.status_code == 200
            assert generated.json()["provider"] == "mock"
            assert generated.json()["advisory_only"] is True
            assert generated.json()[key]


def test_mock_improvement_content_uses_source_projects_and_marks_unknown_facts():
    advisor = CareerAdvisor(Settings(_env_file=None, llm_provider="mock"))
    request = ImprovementContext(
        student={
            "full_name": "Jane Doe",
            "confirmed_skills": ["Node.js", "PostgreSQL"],
            "projects": [
                {
                    "source_id": "profile-0",
                    "source": "PROFILE",
                    "title": "Inventory API",
                    "description": "Built REST endpoints with Node.js and PostgreSQL.",
                    "technologies": ["Node.js", "PostgreSQL"],
                }
            ],
        },
        submitted_cv={"skills": ["Node.js"], "projects": []},
        job={"title": "Backend Developer", "required_skills": ["Node.js"]},
    )

    cv = advisor._mock_cv_improvement(request)
    star = advisor._mock_star_improvement(request)
    letter = advisor._mock_cover_letter(request)

    assert cv.project_order == ["profile-0"]
    assert "Inventory API" not in cv.professional_summary
    assert star.examples[0].source_id == "profile-0"
    assert "no result or metrics are documented" in star.examples[0].result
    assert "Jane Doe" in letter.content
    assert "Inventory API" in letter.content
    assert "Dear Hiring Team" in letter.content
    assert letter.missing_information


def test_improvement_routes_require_explicit_external_provider_consent():
    advisor = CareerAdvisor(groq_config())
    app.dependency_overrides[get_career_advisor] = lambda: advisor
    with TestClient(app) as client:
        response = client.post(
            "/v1/advisor/improvement/cover-letter",
            json={
                "student": {"full_name": "Jane Doe"},
                "submitted_cv": {},
                "job": {"title": "Backend Developer"},
                "consent_to_external_processing": False,
            },
        )
    app.dependency_overrides.pop(get_career_advisor, None)

    assert response.status_code == 403
    assert response.json()["error_code"] == "AI_CONSENT_REQUIRED"


@pytest.mark.parametrize(
    "model", ["openai/gpt-oss-20b", "openai/gpt-oss-120b", "llama-3.3-70b-versatile"]
)
def test_groq_advisor_requires_consent_and_minimizes_contacts(monkeypatch, model):
    monkeypatch.setattr(settings, "llm_provider", "groq")
    captured = []

    def handler(request):
        captured.append(request.content.decode())
        body = json.loads(request.content)
        if model.startswith("openai/gpt-oss-"):
            output = body["response_format"]
            assert output["type"] == "json_schema"
            assert output["json_schema"]["strict"] is True
            schema = output["json_schema"]["schema"]
            assert set(schema["required"]) == set(schema["properties"])
            assert schema["additionalProperties"] is False
        else:
            assert body["response_format"] == {"type": "json_object"}
        payload = {
            "choices": [
                {
                    "finish_reason": "stop",
                    "message": {
                        "content": json.dumps(
                            {
                                "summary": "Strong React and TypeScript base.",
                                "strengths": ["Matches TypeScript and React requirements."],
                                "gaps": ["Add Tailwind CSS experience."],
                                "action_plan": ["Highlight your React project metrics."],
                            }
                        )
                    },
                }
            ]
        }
        return httpx.Response(200, json=payload)

    advisor = CareerAdvisor(groq_config(llm_model=model), httpx.MockTransport(handler))
    app.dependency_overrides[get_career_advisor] = lambda: advisor
    try:
        with TestClient(app) as client:
            no_consent = client.post(
                "/v1/advisor/job-fit",
                json={
                    "student_skills": ["React"],
                    "job_title": "Frontend Intern",
                    "job_description": "React role",
                    "match_score": 80,
                    "consent_to_external_processing": False,
                },
            )
            assert no_consent.status_code == 403
            assert no_consent.json()["error_code"] == "AI_CONSENT_REQUIRED"

            ok = client.post(
                "/v1/advisor/job-fit",
                json={
                    "student_skills": ["React"],
                    "student_experience_summary": (
                        "Reach me at private@example.com or +84 912 345 678"
                    ),
                    "job_title": "Frontend Intern",
                    "job_description": "React role",
                    "match_score": 80,
                    "consent_to_external_processing": True,
                },
            )
            assert ok.status_code == 200
            assert ok.json()["provider"] == "groq"
            assert "private@example.com" not in captured[0]
            assert "+84 912 345 678" not in captured[0]
    finally:
        app.dependency_overrides.clear()


def test_advisor_invalid_json_fails_closed():
    def bad_handler(_request):
        return httpx.Response(
            200,
            json={"choices": [{"finish_reason": "stop", "message": {"content": "{}"}}]},
        )

    advisor = CareerAdvisor(groq_config(), httpx.MockTransport(bad_handler))
    with pytest.raises(ProviderFailure, match="AI_INVALID_RESPONSE"):
        asyncio.run(
            advisor.review_cv(
                CvReviewRequest(skills=["Python"], consent_to_external_processing=True)
            )
        )
    with pytest.raises(ProviderFailure, match="AI_INVALID_RESPONSE"):
        asyncio.run(
            advisor.advise_job_fit(
                JobFitAdviceRequest(
                    student_skills=["Python"],
                    job_title="Backend",
                    job_description="Python APIs",
                    match_score=90,
                    consent_to_external_processing=True,
                )
            )
        )


@pytest.mark.parametrize("locale,language", [("en", "English"), ("vi", "Vietnamese")])
def test_advisor_uses_requested_language_for_both_prompts(monkeypatch, locale, language):
    advisor = CareerAdvisor(groq_config())
    prompts = []

    async def fake_call(prompt, text, schema):
        prompts.append(prompt)
        if "readiness_score" in schema["properties"]:
            return '{"readiness_score": 50, "summary": "OK"}'
        return '{"summary":"OK"}'

    monkeypatch.setattr(advisor, "_call_llm", fake_call)
    shared = {"locale": locale, "consent_to_external_processing": True}
    asyncio.run(advisor.review_cv(CvReviewRequest(**shared)))
    asyncio.run(
        advisor.advise_job_fit(
            JobFitAdviceRequest(
                **shared,
                job_title="Developer",
                job_description="Build APIs",
                match_score=50,
            )
        )
    )
    assert len(prompts) == 2
    assert all(f"all user-facing text in {language}" in prompt for prompt in prompts)


def _sample_compare_payload(**overrides):
    base = {
        "student_skills": ["TypeScript", "React", "Node.js"],
        "student_headline": "Final-year CS student",
        "student_career_goal": "Become a Full-Stack Backend Engineer",
        "student_experience_summary": "Built CareerMatch AI with NestJS and React",
        "jobs": [
            {
                "job_id": "job-1",
                "title": "Backend Intern",
                "company_name": "Acme Cloud",
                "location": "Da Nang",
                "work_mode": "Hybrid",
                "employment_type": "Internship",
                "salary": "8M - 12M VND",
                "experience_level": "Intern",
                "description": "Build NestJS microservices and PostgreSQL APIs.",
                "requirements": "TypeScript, Node.js, PostgreSQL",
                "benefits": "Mentorship and lunch allowance",
                "required_skills": ["TypeScript", "Node.js", "PostgreSQL"],
                "preferred_skills": ["Docker"],
                "matched_skills": ["TypeScript", "Node.js"],
                "missing_skills": ["PostgreSQL"],
                "match_score": 82.0,
            },
            {
                "job_id": "job-2",
                "title": "Frontend Intern",
                "company_name": "Pixel Labs",
                "location": "Ho Chi Minh City",
                "work_mode": "Remote",
                "employment_type": "Internship",
                "salary": None,
                "experience_level": "Intern",
                "description": "Build React design system components.",
                "requirements": "React, TypeScript, Figma",
                "benefits": "Flexible hours",
                "required_skills": ["React", "TypeScript", "Figma"],
                "preferred_skills": [],
                "matched_skills": ["React", "TypeScript"],
                "missing_skills": ["Figma"],
                "match_score": 74.0,
            },
        ],
        "locale": "en",
        "consent_to_external_processing": False,
    }
    return base | overrides


@pytest.mark.parametrize("locale", ["en", "vi"])
def test_mock_compare_jobs_endpoint(locale):
    with TestClient(app) as client:
        response = client.post(
            "/v1/advisor/compare-jobs",
            json=_sample_compare_payload(locale=locale),
        )
        assert response.status_code == 200
        body = response.json()
        assert body["provider"] == "mock"
        assert body["advisory_only"] is True
        assert [item["job_id"] for item in body["recommended_order"]] == ["job-1", "job-2"]
        assert [item["rank"] for item in body["recommended_order"]] == [1, 2]
        assert {item["job_id"] for item in body["job_analyses"]} == {"job-1", "job-2"}
        assert all(item["pros"] and item["cons"] for item in body["job_analyses"])
        assert body["decision_tip"]


def test_compare_jobs_rejects_invalid_counts_and_duplicates():
    with TestClient(app) as client:
        too_few = client.post(
            "/v1/advisor/compare-jobs",
            json=_sample_compare_payload(jobs=[_sample_compare_payload()["jobs"][0]]),
        )
        assert too_few.status_code == 422

        dup_job = _sample_compare_payload()["jobs"][0]
        duplicate = client.post(
            "/v1/advisor/compare-jobs",
            json=_sample_compare_payload(jobs=[dup_job, dup_job]),
        )
        assert duplicate.status_code == 422


def test_groq_compare_jobs_enforces_consent_strict_schema_and_job_id_integrity(monkeypatch):
    monkeypatch.setattr(settings, "llm_provider", "groq")

    def ok_handler(request):
        body = json.loads(request.content)
        schema = body["response_format"]["json_schema"]["schema"]
        assert body["response_format"]["json_schema"]["strict"] is True
        assert set(schema["required"]) == set(schema["properties"])
        assert schema["additionalProperties"] is False
        for definition in schema.get("$defs", {}).values():
            if definition.get("type") == "object":
                assert set(definition["required"]) == set(definition["properties"])
                assert definition["additionalProperties"] is False

        content = {
            "summary": "Backend Intern aligns closer with your full-stack backend goal.",
            "recommended_order": [
                {"job_id": "job-1", "rank": 1, "reason": "Higher match score and clear salary."},
                {"job_id": "job-2", "rank": 2, "reason": "Good React practice but less backend."},
            ],
            "job_analyses": [
                {
                    "job_id": "job-1",
                    "pros": ["Transparent salary", "Matches TypeScript and Node.js"],
                    "cons": ["Missing PostgreSQL"],
                    "career_goal_alignment": "Strong alignment with backend engineering goal.",
                },
                {
                    "job_id": "job-2",
                    "pros": ["Remote work mode", "Matches React"],
                    "cons": ["Salary not listed"],
                    "career_goal_alignment": "Moderate alignment; primarily frontend focus.",
                },
            ],
            "decision_tip": "Apply to Backend Intern first and review PostgreSQL fundamentals.",
        }
        payload = {
            "choices": [{"finish_reason": "stop", "message": {"content": json.dumps(content)}}]
        }
        return httpx.Response(200, json=payload)

    advisor = CareerAdvisor(
        groq_config(llm_model="openai/gpt-oss-20b"),
        httpx.MockTransport(ok_handler),
    )
    app.dependency_overrides[get_career_advisor] = lambda: advisor
    try:
        with TestClient(app) as client:
            no_consent = client.post(
                "/v1/advisor/compare-jobs",
                json=_sample_compare_payload(consent_to_external_processing=False),
            )
            assert no_consent.status_code == 403
            assert no_consent.json()["error_code"] == "AI_CONSENT_REQUIRED"

            ok = client.post(
                "/v1/advisor/compare-jobs",
                json=_sample_compare_payload(consent_to_external_processing=True),
            )
            assert ok.status_code == 200
            assert ok.json()["provider"] == "groq"
            assert ok.json()["recommended_order"][0]["job_id"] == "job-1"
    finally:
        app.dependency_overrides.clear()


def test_groq_compare_jobs_rejects_mismatched_job_ids(monkeypatch):
    monkeypatch.setattr(settings, "llm_provider", "groq")

    def bad_ids_handler(_request):
        content = {
            "summary": "Comparison summary.",
            "recommended_order": [
                {"job_id": "job-1", "rank": 1, "reason": "First"},
                {"job_id": "hallucinated-job", "rank": 2, "reason": "Second"},
            ],
            "job_analyses": [
                {
                    "job_id": "job-1",
                    "pros": ["Good"],
                    "cons": ["Gap"],
                    "career_goal_alignment": "Fits.",
                },
                {
                    "job_id": "job-2",
                    "pros": ["Good"],
                    "cons": ["Gap"],
                    "career_goal_alignment": "Fits.",
                },
            ],
            "decision_tip": "Apply soon.",
        }
        payload = {
            "choices": [{"finish_reason": "stop", "message": {"content": json.dumps(content)}}]
        }
        return httpx.Response(200, json=payload)

    advisor = CareerAdvisor(groq_config(), httpx.MockTransport(bad_ids_handler))
    app.dependency_overrides[get_career_advisor] = lambda: advisor
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/v1/advisor/compare-jobs",
                json=_sample_compare_payload(consent_to_external_processing=True),
            )
            assert resp.status_code == 502
            assert resp.json()["error_code"] == "AI_INVALID_RESPONSE"
    finally:
        app.dependency_overrides.clear()


@pytest.mark.parametrize("locale", ["en", "vi"])
def test_mock_startup_teammate_fit_endpoint(locale):
    with TestClient(app) as client:
        response = client.post(
            "/v1/advisor/startup-fit",
            json={
                "project_title": "Campus FoodShare",
                "project_stage": "MVP",
                "project_domain": "EdTech / Sustainability",
                "project_description": "Connect students to reduce campus food waste.",
                "role_title": "Backend Co-founder",
                "role_description": "Build NestJS + PostgreSQL APIs.",
                "required_skills": ["TypeScript", "NestJS", "PostgreSQL"],
                "preferred_skills": ["Docker"],
                "candidate_headline": "Final-year CS student",
                "candidate_career_goal": "Build scalable startup products",
                "candidate_skills": ["TypeScript", "NestJS"],
                "cv_extracted_skills": ["TypeScript", "PostgreSQL"],
                "cv_projects": ["CareerMatch AI"],
                "match_score": 88.0,
                "matched_skills": ["TypeScript", "NestJS", "PostgreSQL"],
                "missing_skills": [],
                "locale": locale,
                "consent_to_external_processing": False,
            },
        )
        assert response.status_code == 200
        body = response.json()
        assert body["provider"] == "mock"
        assert body["advisory_only"] is True
        assert body["team_value_add"]
        assert body["risks_and_gaps"]
        assert len(body["interview_questions"]) >= 2
