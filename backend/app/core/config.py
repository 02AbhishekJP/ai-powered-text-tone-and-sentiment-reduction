"""Application configuration and environment validation."""

from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path
from typing import Literal
from urllib.parse import urlsplit

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parents[2]
ROOT_DIR = BASE_DIR.parent


def normalize_database_url(url: str) -> str:
    """Normalize PostgreSQL URLs to use the psycopg v3 SQLAlchemy dialect."""
    cleaned = url.strip()
    if cleaned.startswith("postgres://"):
        return "postgresql+psycopg://" + cleaned[len("postgres://") :]
    if cleaned.startswith("postgresql://"):
        return "postgresql+psycopg://" + cleaned[len("postgresql://") :]
    return cleaned


class Settings(BaseSettings):
    """Validated runtime settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=(str(BASE_DIR / ".env"), str(ROOT_DIR / ".env")),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    APP_NAME: str = "TextAnalyzer AI"
    APP_VERSION: str = "1.0.0"
    APP_ENV: Literal["development", "production", "test"] = "development"
    API_V1_PREFIX: str = "/api/v1"

    # Database
    DATABASE_URL: str = Field(
        default="",
        description="PostgreSQL (or SQLite for tests) SQLAlchemy connection string.",
    )

    # Authentication & JWT
    JWT_SECRET_KEY: str = Field(
        default="",
        description="Secret key used to sign JWT access tokens.",
    )
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = Field(default=60, ge=1, le=10080)

    # Cookie & CSRF configuration
    COOKIE_ACCESS_NAME: str = "access_token"
    COOKIE_CSRF_NAME: str = "csrf_token"
    COOKIE_SAMESITE: Literal["lax", "strict", "none"] = "lax"
    COOKIE_SECURE: bool | None = None
    COOKIE_DOMAIN: str | None = None

    # CORS & Frontend
    FRONTEND_URL: str = "http://localhost:5173"
    FRONTEND_APP_URL: str = ""
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Google Gemini AI
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.1-flash-lite"
    GEMINI_FALLBACK_MODELS: str = "gemini-3.5-flash-lite,gemini-flash-lite-latest,gemini-flash-latest"
    GEMINI_TIMEOUT_SECONDS: int = Field(default=30, ge=5, le=120)
    GEMINI_MAX_OUTPUT_TOKENS: int = Field(default=1024, ge=128, le=2048)

    # Request limits, rate limits & optional analysis cache
    MAX_REQUEST_BODY_BYTES: int = Field(default=102400, ge=10240)
    RATE_LIMIT_AUTH_REQUESTS: int = Field(default=10, ge=1, le=1000)
    RATE_LIMIT_AUTH_WINDOW_SECONDS: int = Field(default=60, ge=1, le=3600)
    RATE_LIMIT_AI_REQUESTS: int = Field(default=5, ge=1, le=1000)
    RATE_LIMIT_AI_WINDOW_SECONDS: int = Field(default=60, ge=1, le=3600)
    ENABLE_ANALYSIS_CACHE: bool = True

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def _clean_db_url(cls, v: str) -> str:
        return normalize_database_url(str(v or ""))

    @field_validator("COOKIE_SAMESITE", mode="before")
    @classmethod
    def _lowercase_samesite(cls, v: str) -> str:
        return str(v or "lax").strip().lower()

    @model_validator(mode="after")
    def _validate_required_settings(self) -> "Settings":
        if self.APP_ENV == "test":
            if not self.DATABASE_URL:
                self.DATABASE_URL = "sqlite:///./test_textanalyzer.db"
            if not self.JWT_SECRET_KEY:
                self.JWT_SECRET_KEY = "test-only-jwt-secret-key-32-chars-minimum"
        else:
            missing: list[str] = []
            if not self.DATABASE_URL:
                missing.append("DATABASE_URL")
            if not self.JWT_SECRET_KEY:
                missing.append("JWT_SECRET_KEY")

            if missing:
                raise ValueError(
                    "Missing required environment variable(s): "
                    + ", ".join(missing)
                    + ". Copy .env.example to backend/.env and provide valid values."
                )

            if self.APP_ENV == "production":
                placeholder_markers = (
                    "replace-with",
                    "changeme",
                    "your-secret",
                    "example",
                )
                lowered = self.JWT_SECRET_KEY.lower()
                if len(self.JWT_SECRET_KEY) < 32 or any(
                    marker in lowered for marker in placeholder_markers
                ):
                    raise ValueError(
                        "JWT_SECRET_KEY must be at least 32 characters and non-placeholder in production."
                    )

        if self.COOKIE_SECURE is None:
            self.COOKIE_SECURE = self.APP_ENV == "production"

        if self.COOKIE_SAMESITE == "none" and not self.COOKIE_SECURE and self.APP_ENV == "production":
            self.COOKIE_SECURE = True

        return self

    @property
    def cors_origins_list(self) -> list[str]:
        origins: list[str] = []

        def _add_origin(raw: str) -> None:
            cleaned = raw.strip().rstrip("/")
            if not cleaned:
                return
            parsed = urlsplit(cleaned)
            if parsed.scheme and parsed.netloc:
                normalized = f"{parsed.scheme.lower()}://{parsed.netloc.lower()}"
                if normalized not in origins:
                    origins.append(normalized)
            if cleaned not in origins:
                origins.append(cleaned)

        for origin in self.CORS_ORIGINS.split(","):
            _add_origin(origin)
        _add_origin(self.FRONTEND_URL)
        if self.FRONTEND_APP_URL:
            _add_origin(self.FRONTEND_APP_URL)
        return origins

    @property
    def is_gemini_configured(self) -> bool:
        key = self.GEMINI_API_KEY.strip()
        return bool(key) and key != "your-google-gemini-api-key-here"

    @property
    def gemini_fallback_models_list(self) -> list[str]:
        return [
            m.strip()
            for m in self.GEMINI_FALLBACK_MODELS.split(",")
            if m.strip() and m.strip() != self.GEMINI_MODEL.strip()
        ]


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()


def reset_settings_cache() -> None:
    """Clear settings cache (useful in tests when env vars change)."""
    get_settings.cache_clear()
