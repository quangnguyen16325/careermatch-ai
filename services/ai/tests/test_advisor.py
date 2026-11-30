import asyncio
import json

import httpx
import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.advisor import CareerAdvisor, CvReviewRequest, JobFitAdviceRequest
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
    asyncio.run(advisor.advise_job_fit(JobFitAdviceRequest(
        **shared, job_title="Developer", job_description="Build APIs", match_score=50,
    )))
    assert len(prompts) == 2
    assert all(f"all user-facing text in {language}" in prompt for prompt in prompts)
