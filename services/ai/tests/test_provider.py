import asyncio
import json

import httpx
import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr, ValidationError

from app.config import Settings
from app.main import app, get_extraction_provider, settings
from app.provider import MAX_RESPONSE_BYTES, GeminiProvider, ProviderFailure, minimize_contacts
from app.services import analyze_cv

SOURCE = "Built APIs using Python and Docker. Education 2022-2026."
KEY = "synthetic-private-key-never-print"


def config(**extra):
    values = {
        "llm_provider": "gemini",
        "llm_api_key": SecretStr(KEY),
        "llm_model": "configured-model",
        "llm_allow_external": True,
    }
    return Settings(_env_file=None, **(values | extra))


def extraction(**extra):
    return {
        "skills": [{"name": "Python", "confidence": 0.9, "evidence": "using Python and Docker"}],
        "education": [],
        "projects": [],
        "experience": [],
        "certificates": [],
        "career_goal": None,
        **extra,
    }


def envelope(output=None, **extra):
    return {
        "modelVersion": "configured-model-001",
        "candidates": [
            {
                "finishReason": "STOP",
                "content": {
                    "parts": [{"text": json.dumps(extraction() if output is None else output)}]
                },
            }
        ],
        **extra,
    }


def run(provider, source=SOURCE):
    return asyncio.run(provider.analyze(source, "test-correlation"))


def test_real_adapter_request_minimization_and_validated_metadata():
    def handler(request):
        assert str(request.url) == (
            "https://generativelanguage.googleapis.com/v1beta/models/configured-model:generateContent"
        )
        assert request.headers["x-goog-api-key"] == KEY
        body = json.loads(request.content)
        assert KEY not in request.content.decode()
        assert "private@example.com" not in request.content.decode()
        assert "+84 912 345 678" not in request.content.decode()
        assert "test-correlation" not in request.content.decode()
        assert "2022-2026" in request.content.decode()
        assert "tools" not in body
        assert body["generationConfig"]["responseMimeType"] == "application/json"
        assert body["generationConfig"]["responseJsonSchema"]["additionalProperties"] is False
        return httpx.Response(200, json=envelope())

    result = run(
        GeminiProvider(config(), httpx.MockTransport(handler)),
        SOURCE + " private@example.com +84 912 345 678",
    )
    assert result.provider == "gemini"
    assert result.model == "configured-model"
    assert result.model_version == "configured-model-001"
    assert result.prompt_version == "cv-evidence-v1"
    assert result.correlation_id == "test-correlation"
    assert result.skills[0].name == "python"


@pytest.mark.parametrize(
    "field,value",
    [
        ("llm_allow_external", False),
        ("llm_api_key", None),
        ("llm_api_key", SecretStr("")),
        ("llm_model", None),
    ],
)
def test_missing_opt_in_or_credentials_never_calls_network(field, value):
    called = []
    cfg = config().model_copy(update={field: value})
    with pytest.raises(ProviderFailure, match="AI_CONFIGURATION_ERROR"):
        run(GeminiProvider(cfg, httpx.MockTransport(lambda request: called.append(request))))
    assert called == []


@pytest.mark.parametrize(
    "status,code",
    [
        (401, "AI_UNAVAILABLE"),
        (403, "AI_UNAVAILABLE"),
        (404, "AI_UNAVAILABLE"),
        (500, "AI_UNAVAILABLE"),
        (429, "AI_RATE_LIMITED"),
    ],
)
def test_provider_failures_are_safe_and_not_retried_by_default(status, code):
    attempts = []

    def handler(request):
        attempts.append(1)
        return httpx.Response(
            status, json={"message": KEY + SOURCE}, headers={"retry-after": "120"}
        )

    with pytest.raises(ProviderFailure) as error:
        run(GeminiProvider(config(), httpx.MockTransport(handler)))
    assert error.value.code == code
    assert len(attempts) == 1
    assert KEY not in str(error.value) and SOURCE not in str(error.value)
    if status == 429:
        assert error.value.retry_after == 120


def test_only_explicit_transient_responses_retry_with_a_fixed_bound():
    attempts = []

    def handler(request):
        attempts.append(1)
        return httpx.Response(503 if len(attempts) == 1 else 200, json=envelope())

    assert run(GeminiProvider(config(llm_max_retries=1), httpx.MockTransport(handler))).skills
    assert len(attempts) == 2
    attempts.clear()
    with pytest.raises(ProviderFailure):
        run(
            GeminiProvider(
                config(llm_max_retries=1),
                httpx.MockTransport(lambda request: (attempts.append(1) or httpx.Response(503))),
            )
        )
    assert len(attempts) == 2


def test_wall_timeout_cancels_and_releases_capacity_without_retry():
    attempts = []

    async def handler(request):
        attempts.append(1)
        await asyncio.sleep(1)
        return httpx.Response(200, json=envelope())

    provider = GeminiProvider(
        config(llm_timeout_seconds=0.1, llm_max_retries=1), httpx.MockTransport(handler)
    )
    with pytest.raises(ProviderFailure, match="AI_TIMEOUT"):
        run(provider)
    assert provider.inflight == 0 and len(attempts) == 1


def test_bounded_capacity_does_not_queue_or_send_excess_work():
    async def check():
        started, finish = asyncio.Event(), asyncio.Event()

        async def handler(request):
            started.set()
            await finish.wait()
            return httpx.Response(200, json=envelope())

        provider = GeminiProvider(config(llm_max_inflight=1), httpx.MockTransport(handler))
        task = asyncio.create_task(provider.analyze(SOURCE))
        await started.wait()
        with pytest.raises(ProviderFailure, match="AI_BUSY"):
            await provider.analyze(SOURCE)
        finish.set()
        await task
        assert provider.inflight == 0

    asyncio.run(check())


@pytest.mark.parametrize(
    "payload",
    [
        [],
        {"candidates": None},
        {"candidates": []},
        {"candidates": ["bad"]},
        envelope(candidates=[{"finishReason": "MAX_TOKENS"}]),
        envelope(candidates=[{"finishReason": "STOP", "content": {"parts": ["bad"]}}]),
        envelope(candidates=[{"finishReason": "STOP", "content": {"parts": [{"text": None}]}}]),
        envelope(modelVersion=None),
        envelope(modelVersion="private/version"),
        envelope({**extraction(), "unknown": True}),
        envelope(
            {
                **extraction(),
                "skills": [{"name": "Rust", "confidence": 0.9, "evidence": "not in CV"}],
            }
        ),
        envelope({**extraction(), "skills": extraction()["skills"] * 2}),
        envelope(
            {
                **extraction(),
                "skills": [{"name": "Python", "confidence": True, "evidence": "Python"}],
            }
        ),
        envelope(
            {
                **extraction(),
                "skills": [{"name": "Python", "confidence": 1.1, "evidence": "Python"}],
            }
        ),
    ],
)
def test_malformed_unfinished_or_unsupported_evidence_is_not_a_success(payload):
    with pytest.raises(ProviderFailure, match="AI_INVALID_RESPONSE"):
        run(
            GeminiProvider(
                config(), httpx.MockTransport(lambda request: httpx.Response(200, json=payload))
            )
        )


def test_response_size_bound_and_no_redirect_following():
    for response in [
        httpx.Response(200, content=b"a" * (MAX_RESPONSE_BYTES + 1)),
        httpx.Response(302, headers={"location": "https://untrusted.example/"}),
    ]:
        calls = []

        def handler(request, calls=calls, response=response):
            calls.append(request)
            return response

        with pytest.raises(ProviderFailure):
            run(GeminiProvider(config(), httpx.MockTransport(handler)))
        assert len(calls) == 1


def test_contacts_masked_but_years_preserved_and_long_non_email_text_bounded():
    assert "2022-2026" in minimize_contacts(SOURCE)
    assert "@" not in minimize_contacts("a@example.com")
    assert minimize_contacts("x" * 100_000) == "x" * 100_000


def test_mock_does_not_masquerade_as_real_provider():
    with pytest.raises(ValueError):
        analyze_cv(SOURCE, "gemini")


def test_config_limits_keys_and_model_paths_are_safe():
    assert KEY not in repr(config())
    for extra in [
        {"llm_max_retries": 2},
        {"llm_timeout_seconds": 46},
        {"llm_max_inflight": 5},
        {"llm_model": "../../escape"},
    ]:
        with pytest.raises(ValidationError):
            config(**extra)


def test_http_dispatch_safe_errors_and_validation(monkeypatch):
    monkeypatch.setattr(settings, "llm_provider", "gemini")
    provider = GeminiProvider(
        config(),
        httpx.MockTransport(
            lambda request: httpx.Response(429, text=KEY + SOURCE, headers={"retry-after": "12"})
        ),
    )
    app.dependency_overrides[get_extraction_provider] = lambda: provider
    try:
        with TestClient(app) as client:
            response = client.post(
                "/v1/cv/analyze", json={"text": SOURCE, "consent_to_external_processing": True}
            )
            assert response.status_code == 429
            assert response.json()["error_code"] == "AI_RATE_LIMITED"
            assert response.headers["Retry-After"] == "12"
            assert response.headers["Cache-Control"] == "no-store"
            assert KEY not in response.text and SOURCE not in response.text
            invalid = client.post("/v1/cv/analyze", json={"text": SOURCE * 3000})
            assert invalid.status_code == 422
            assert SOURCE not in invalid.text
            empty = client.post("/v1/cv/analyze", json={"text": "   "})
            assert empty.status_code == 422
    finally:
        app.dependency_overrides.clear()


def test_http_real_success_and_unknown_provider_fail_closed(monkeypatch):
    monkeypatch.setattr(settings, "llm_provider", "gemini")
    app.dependency_overrides[get_extraction_provider] = lambda: GeminiProvider(
        config(), httpx.MockTransport(lambda request: httpx.Response(200, json=envelope()))
    )
    try:
        with TestClient(app) as client:
            result = client.post(
                "/v1/cv/analyze", json={"text": SOURCE, "consent_to_external_processing": True}
            )
            assert result.status_code == 200 and result.json()["provider"] == "gemini"
            monkeypatch.setattr(settings, "llm_provider", "unknown")
            assert (
                client.post(
                    "/v1/cv/analyze", json={"text": SOURCE, "consent_to_external_processing": True}
                ).status_code
                == 503
            )
    finally:
        app.dependency_overrides.clear()


@pytest.mark.parametrize(
    "value,expected", [("invalid", 60), ("\u00b2", 60), ("99999999", 60), ("0", 1), ("5", 5)]
)
def test_rate_limit_header_is_bounded_and_safely_parsed(value, expected):
    response = httpx.Response(429, headers=[(b"retry-after", value.encode("latin1"))])
    with pytest.raises(ProviderFailure) as error:
        run(GeminiProvider(config(), httpx.MockTransport(lambda request: response)))
    assert error.value.code == "AI_RATE_LIMITED"
    assert error.value.retry_after == expected


def test_ambiguous_read_timeout_and_network_errors_are_not_retried():
    for error in [
        httpx.ReadTimeout("private transport detail"),
        httpx.ConnectError("private detail"),
    ]:
        calls = []

        def handler(request, calls=calls, error=error):
            calls.append(1)
            raise error

        with pytest.raises(ProviderFailure) as caught:
            run(GeminiProvider(config(llm_max_retries=1), httpx.MockTransport(handler)))
        assert len(calls) == 1
        assert "private" not in str(caught.value)


def test_private_validation_does_not_echo_unknown_fields(monkeypatch):
    monkeypatch.setattr(settings, "llm_provider", "mock")
    with TestClient(app) as client:
        response = client.post("/v1/cv/analyze", json={"text": SOURCE, "accountSecret": KEY})
        assert response.status_code == 422
        assert KEY not in response.text and SOURCE not in response.text
        result = client.post(
            "/v1/cv/analyze", json={"text": SOURCE, "consent_to_external_processing": True}
        )
        assert result.headers["Cache-Control"] == "no-store"


def test_openapi_errors_match_safe_runtime_envelope():
    with TestClient(app) as client:
        schema = client.get("/openapi.json").json()
    for path in ["/v1/cv/analyze", "/v1/matches/calculate"]:
        response_schema = schema["paths"][path]["post"]["responses"]["422"]["content"][
            "application/json"
        ]["schema"]
        assert response_schema["$ref"].endswith("/ErrorResponse")


def test_failed_live_probe_overwrites_stale_success_without_export(tmp_path, monkeypatch, capsys):
    import sys

    from scripts.check_live_provider import main

    env = tmp_path / "private.env"
    env.write_text(
        "LLM_PROVIDER=gemini\nLLM_MODEL=configured-model\nLLM_API_KEY="
        + KEY
        + "\nLLM_ALLOW_EXTERNAL=false\n"
    )
    output = tmp_path / "report.json"
    output.write_text('{"passed": true}')
    monkeypatch.setattr(
        sys, "argv", ["probe", "--env-file", str(env), "--allow-live", "--output", str(output)]
    )
    assert main() == 1
    assert json.loads(output.read_text())["passed"] is False
    assert KEY not in output.read_text() + capsys.readouterr().out


def test_http_consent_and_expected_provider_are_checked_before_export(monkeypatch):
    monkeypatch.setattr(settings, "llm_provider", "gemini")

    class MustNotCall:
        async def analyze(self, *_args):
            raise AssertionError("External export must not occur")

    app.dependency_overrides[get_extraction_provider] = lambda: MustNotCall()
    try:
        with TestClient(app) as client:
            assert client.post("/v1/cv/analyze", json={"text": SOURCE}).status_code == 403
            for extra in [
                {"expected_provider": "mock"},
                {"expected_model": "other-model", "consent_to_external_processing": True},
            ]:
                response = client.post("/v1/cv/analyze", json={"text": SOURCE, **extra})
                assert response.status_code == 503
                assert response.json()["error_code"] == "AI_CONFIGURATION_ERROR"
    finally:
        app.dependency_overrides.clear()


def test_recorded_provider_outcomes_through_cv_api(monkeypatch):
    from pathlib import Path

    fixture = Path(__file__).parent / "fixtures/provider_outcomes.json"
    monkeypatch.setattr(settings, "llm_provider", "gemini")

    def transport(case):
        def handle(request):
            if case == "timeout":
                raise httpx.ReadTimeout("synthetic timeout", request=request)
            if case == "unavailable":
                return httpx.Response(503)
            if case == "invalid_output":
                return httpx.Response(200, json=envelope(output={"skills": 99}))
            assert case == "success"
            return httpx.Response(200, json=envelope())
        return httpx.MockTransport(handle)

    with TestClient(app) as client:
        for outcome in json.loads(fixture.read_text()):
            adapter = GeminiProvider(config(), transport(outcome["case"]))
            monkeypatch.setattr("app.main.gemini_provider", adapter)
            response = client.post("/v1/cv/analyze", json={
                "text": SOURCE, "consent_to_external_processing": True,
            })
            assert response.status_code == outcome["status"]
            data = response.json()
            if "error_code" in outcome:
                assert data["error_code"] == outcome["error_code"]
                assert SOURCE not in response.text
            else:
                assert [skill["name"] for skill in data["skills"]] == outcome["skills"]


def test_gemini_preserves_first_grounded_alias_and_custom_skills():
    source = "Used psql and Postgres alongside Rust and Straße."
    pairs = [("PSQL", "psql", 0.8), ("Postgres", "Postgres", 1), ("Rust", "Rust", 0.9),
             ("Straße", "Straße", 0.9)]
    output = extraction(skills=[
        {"name": name, "evidence": evidence, "confidence": score} for name, evidence, score in pairs
    ])
    provider = GeminiProvider(config(), httpx.MockTransport(
        lambda _: httpx.Response(200, json=envelope(output))
    ))
    result = run(provider, source)
    assert [(s.name, s.evidence) for s in result.skills] == [
        ("postgresql", "psql"), ("rust", "Rust"), ("straße", "Straße"),
    ]
    assert result.skills[0].confidence == 0.8


def test_ungrounded_duplicate_alias_still_invalidates_response():
    output = extraction(skills=[
        {"name": "NodeJS", "evidence": "NodeJS", "confidence": 1},
        {"name": "Node.js", "evidence": "invented project", "confidence": 1},
    ])
    provider = GeminiProvider(config(), httpx.MockTransport(
        lambda _: httpx.Response(200, json=envelope(output))
    ))
    with pytest.raises(ProviderFailure, match="AI_INVALID_RESPONSE"):
        run(provider, "NodeJS")


def test_live_probe_disables_retries_even_when_service_enables_them(tmp_path, monkeypatch):
    import sys

    from scripts import check_live_provider as probe

    env = tmp_path / "probe.env"
    env.write_text("LLM_PROVIDER=gemini\nLLM_MAX_RETRIES=1\n")
    output = tmp_path / "report.json"
    seen = []

    class FakeProvider:
        def __init__(self, settings):
            seen.append(settings.llm_max_retries)

        async def analyze(self, *_):
            raise ProviderFailure("AI_UNAVAILABLE")

    monkeypatch.setattr(probe, "GeminiProvider", FakeProvider)
    monkeypatch.setattr(sys, "argv", ["probe", "--env-file", str(env), "--allow-live",
                                      "--output", str(output)])
    assert probe.main() == 1
    assert seen == [0]
    assert json.loads(output.read_text())["errorCode"] == "AI_UNAVAILABLE"
    assert output.stat().st_mode & 0o077 == 0


def test_missing_live_configuration_replaces_stale_success(tmp_path, monkeypatch):
    import sys

    from scripts.check_live_provider import main

    output = tmp_path / "result.json"
    output.write_text('{"passed":true}')
    monkeypatch.setattr(sys, "argv", ["probe", "--env-file", str(tmp_path / "missing"),
                                      "--allow-live", "--output", str(output)])
    assert main() == 1
    assert json.loads(output.read_text())["passed"] is False


def test_groq_uses_minimized_text_and_validates_provider_identity():
    from app.provider import GroqProvider

    def respond(request):
        assert request.url == "https://api.groq.com/openai/v1/chat/completions"
        assert request.headers["Authorization"] == f"Bearer {KEY}"
        payload = json.loads(request.content)
        assert payload["messages"][1]["content"] == SOURCE + " [email removed]"
        content = json.dumps(extraction())
        return httpx.Response(200, json={
            "model": "configured-model",
            "choices": [{"finish_reason": "stop", "message": {"content": content}}],
        })

    provider = GroqProvider(config(llm_provider="groq"), httpx.MockTransport(respond))
    result = asyncio.run(provider.analyze(SOURCE + " student@example.com"))
    assert result.provider == "groq"
    assert result.model_version == "configured-model"
    assert result.skills[0].name == "python"


def test_groq_reasoning_model_sets_low_effort_and_strips_fences():
    from app.provider import GroqProvider

    attempts = 0

    def respond(request):
        nonlocal attempts
        attempts += 1
        payload = json.loads(request.content)
        assert payload["reasoning_effort"] == "low"
        assert payload["response_format"]["json_schema"]["strict"] is True
        if attempts == 1:
            return httpx.Response(400, json={"error": {"code": "json_validate_failed"}})
        output = extraction()
        output["skills"].append({"name": "Rust", "confidence": 0.8, "evidence": "built a Rust API"})
        fenced = f"```json\n{json.dumps(output)}\n```"
        return httpx.Response(200, json={
            "model": "openai/gpt-oss-20b",
            "choices": [{"finish_reason": "stop", "message": {"content": fenced}}],
        })

    provider = GroqProvider(
        config(llm_provider="groq", llm_model="openai/gpt-oss-20b", llm_max_retries=1),
        httpx.MockTransport(respond),
    )
    result = asyncio.run(provider.analyze(SOURCE))
    assert attempts == 2
    assert result.provider == "groq"
    assert result.model == "openai/gpt-oss-20b"
    assert [skill.name for skill in result.skills] == ["python"]


def test_groq_handles_pdf_punctuation_and_empty_optional_fields():
    from app.provider import GroqProvider

    pdf_source = (
        "ROMS (Restaurant Order Management System) 2026\n"
        "React • Spring Boot • MySQL • TypeScript\n"
        "Food Ordering Mobile App 2025 – Present\n"
        "Kotlin • Jetpack Compose • MongoDB"
    )

    def respond(request):
        payload = json.loads(request.content)
        assert payload["max_completion_tokens"] >= 8192
        output = {
            "skills": [
                {
                    "name": "React",
                    "confidence": 0.84,
                    "evidence": "React, Spring Boot, MySQL, TypeScript",
                },
                {
                    "name": "Kotlin",
                    "confidence": 0.82,
                    "evidence": "Built native Android app with Kotlin",
                },
                {"name": "Rust", "confidence": 0.7, "evidence": "Invented Rust microservice"},
            ],
            "education": [""],
            "projects": ["ROMS - Restaurant Order Management System (2026)", "   "],
            "experience": [],
            "certificates": [],
            "career_goal": "",
        }
        return httpx.Response(200, json={
            "model": "openai/gpt-oss-20b",
            "choices": [{"finish_reason": "stop", "message": {"content": json.dumps(output)}}],
        })

    provider = GroqProvider(
        config(llm_provider="groq", llm_model="openai/gpt-oss-20b"),
        httpx.MockTransport(respond),
    )
    result = asyncio.run(provider.analyze(pdf_source))
    assert [skill.name for skill in result.skills] == ["react", "kotlin"]
    from app.provider import normalized

    assert all(normalized(skill.evidence) in normalized(pdf_source) for skill in result.skills)
    assert result.education == []
    assert result.projects == ["ROMS - Restaurant Order Management System (2026)"]
    assert result.career_goal is None
