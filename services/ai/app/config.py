from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

REPOSITORY_ENV_FILE = Path(__file__).resolve().parents[3] / ".env"


class Settings(BaseSettings):
    app_name: str = "CareerMatch AI Service"
    app_version: str = "0.1.0"
    llm_provider: str = "mock"
    llm_api_key: str | None = None
    timeout_seconds: float = 10.0
    max_retries: int = 3

    model_config = SettingsConfigDict(env_file=REPOSITORY_ENV_FILE, extra="ignore")

    @property
    def is_mock(self) -> bool:
        return self.llm_provider.lower() in {"mock", "test", "test-override"}

    def validate_provider_credentials(self) -> tuple[bool, str | None]:
        """Validate whether the configured provider has required credentials."""
        provider = self.llm_provider.lower()
        if self.is_mock:
            return True, None
        if provider in {"openai", "gemini"} and not self.llm_api_key:
            return False, f"Provider '{provider}' requires LLM_API_KEY"
        return True, None


settings = Settings()
