from functools import lru_cache
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.8-flash"
    supabase_url: str = ""
    supabase_key: str = ""
    supabase_bucket: str = "documents"
    cors_origins: str = "http://localhost:5173,http://localhost:8080"
    auth_secret_key: str = ""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator("gemini_api_key", "gemini_model", "supabase_key", "auth_secret_key", mode="before")
    @classmethod
    def strip_env_strings(cls, value: str) -> str:
        return value.strip() if isinstance(value, str) else value

    @field_validator("supabase_url", mode="before")
    @classmethod
    def normalize_supabase_url(cls, value: str) -> str:
        if not isinstance(value, str):
            return value
        cleaned = value.strip().rstrip("/")
        if cleaned.endswith("/rest/v1"):
            cleaned = cleaned[: -len("/rest/v1")]
        return cleaned.rstrip("/")

    @property
    def cors_origin_list(self) -> list[str]:
        origins = [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]
        # Always include standard local dev origins explicitly
        for default in (
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://localhost:8080",
            "http://127.0.0.1:8080",
        ):
            if default not in origins:
                origins.append(default)
        return origins

    @property
    def gemini_configured(self) -> bool:
        return bool(self.gemini_api_key and self.gemini_api_key != "your_gemini_api_key_here")

    @property
    def supabase_configured(self) -> bool:
        return bool(
            self.supabase_url
            and self.supabase_key
            and "your-project-ref" not in self.supabase_url
            and self.supabase_key != "your_supabase_service_role_or_anon_key_here"
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()
