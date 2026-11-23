from pathlib import Path

from fastapi.testclient import TestClient

from app.config import REPOSITORY_ENV_FILE, Settings
from app.main import app


def test_env_location_is_relative_to_repository_not_working_directory(monkeypatch, tmp_path):
    expected = Path(__file__).resolve().parents[3] / ".env"
    monkeypatch.chdir(tmp_path)
    assert REPOSITORY_ENV_FILE == expected
    assert Settings.model_config["env_file"] == expected


def test_process_environment_overrides_file(monkeypatch, tmp_path):
    env_file = tmp_path / ".env"
    env_file.write_text("LLM_PROVIDER=mock\n", encoding="utf-8")
    monkeypatch.setenv("LLM_PROVIDER", "test-override")
    assert Settings(_env_file=env_file).llm_provider == "test-override"


def test_missing_env_file_uses_defaults_without_loading_cwd_file(monkeypatch, tmp_path):
    monkeypatch.delenv("LLM_PROVIDER", raising=False)
    monkeypatch.chdir(tmp_path)
    (tmp_path / ".env").write_text("LLM_PROVIDER=unexpected\n", encoding="utf-8")
    assert Settings(_env_file=tmp_path / "missing.env").llm_provider == "mock"


def test_mock_provider_requires_no_credentials(tmp_path):
    s = Settings(_env_file=tmp_path / "empty.env", llm_provider="mock", llm_api_key=None)
    assert s.is_mock is True
    ready, error = s.validate_provider_credentials()
    assert ready is True
    assert error is None


def test_external_provider_requires_credentials(tmp_path):
    s = Settings(_env_file=tmp_path / "empty.env", llm_provider="openai", llm_api_key=None)
    assert s.is_mock is False
    ready, error = s.validate_provider_credentials()
    assert ready is False
    assert "LLM_API_KEY" in error

    s_ready = Settings(
        _env_file=tmp_path / "empty.env",
        llm_provider="openai",
        llm_api_key="sk-test-key",
    )
    ready, error = s_ready.validate_provider_credentials()
    assert ready is True
    assert error is None


def test_health_ready_endpoint():
    client = TestClient(app)
    response = client.get("/health/ready")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["provider"] == "mock"
    assert data["provider_ready"] is True
