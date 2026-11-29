from pathlib import Path

from pydantic import Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

REPOSITORY_ENV_FILE = Path(__file__).resolve().parents[3] / ".env"


class Settings(BaseSettings):
    app_name: str = "CareerMatch AI Service"
    app_version: str = "0.1.0"
    llm_provider: str = "mock"
    llm_api_key: SecretStr | None = None
    # A model is deliberately required for real calls; never silently choose a paid fallback.
    llm_model: str | None = Field(
        default=None,
        max_length=120,
        pattern=r"^[A-Za-z0-9][A-Za-z0-9._-]*(/[A-Za-z0-9][A-Za-z0-9._-]*)?$",
    )
    llm_allow_external: bool = False
    match_semantic_percent: int = Field(default=40, ge=0, le=100)
    llm_timeout_seconds: float = Field(default=30, ge=0.1, le=45)
    llm_max_retries: int = Field(default=0, ge=0, le=1)
    llm_max_inflight: int = Field(default=2, ge=1, le=4)
    llm_max_output_tokens: int = Field(default=4096, ge=512, le=8192)

    def external_provider_configured(self) -> bool:
        return bool(
            self.llm_allow_external
            and self.llm_model
            and self.llm_api_key
            and self.llm_api_key.get_secret_value().strip()
        )

    @model_validator(mode="after")
    def validate_model_namespace(self):
        if self.llm_model and "/" in self.llm_model and self.llm_provider != "groq":
            raise ValueError("Namespaced models require Groq")
        return self

    @field_validator("llm_model", mode="before")
    @classmethod
    def absent_model(cls, value):
        return None if value == "" else value

    model_config = SettingsConfigDict(
        env_file=REPOSITORY_ENV_FILE, extra="ignore", hide_input_in_errors=True
    )


settings = Settings()
