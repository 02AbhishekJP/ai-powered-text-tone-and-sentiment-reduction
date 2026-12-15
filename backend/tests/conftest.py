"""Shared Pytest fixtures for TextAnalyzer AI backend tests."""

from __future__ import annotations

import os
from collections.abc import Generator
from pathlib import Path
from types import SimpleNamespace

# Set test environment variables before importing application modules
os.environ["APP_ENV"] = "test"
os.environ["JWT_SECRET_KEY"] = "pytest-jwt-secret-key-at-least-32-characters-long"
os.environ["GEMINI_API_KEY"] = "test-gemini-api-key"
os.environ["GEMINI_MODEL"] = "gemini-flash-latest"
os.environ["ENABLE_ANALYSIS_CACHE"] = "false"
os.environ["COOKIE_SECURE"] = "false"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import reset_settings_cache
from app.core.rate_limiter import rate_limiter
from app.database import Base, create_db_engine, get_db
from app.main import create_app
from app.services.ai_service import ai_service


def make_words(count: int, prefix: str = "token") -> str:
    """Generate a deterministic string with exactly ``count`` whitespace-separated words."""
    return " ".join(f"{prefix}{i}" for i in range(1, count + 1))


def make_ten_valid_texts(words_each: int = 180) -> list[str]:
    """Generate 10 valid texts each having ``words_each`` words (150-250)."""
    return [make_words(words_each, prefix=f"t{idx}_") for idx in range(1, 11)]


def fake_gemini_response(text: str | None) -> SimpleNamespace:
    """Create a minimal mock object matching google-genai GenerateContentResponse."""
    return SimpleNamespace(text=text)


@pytest.fixture()
def db_session_factory(tmp_path: Path) -> Generator[sessionmaker[Session], None, None]:
    db_file = tmp_path / "test_suite.db"
    db_url = f"sqlite:///{db_file.as_posix()}"
    os.environ["DATABASE_URL"] = db_url
    reset_settings_cache()

    engine = create_db_engine(db_url)
    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(
        bind=engine,
        autocommit=False,
        autoflush=False,
        expire_on_commit=False,
    )
    try:
        yield TestingSessionLocal
    finally:
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


@pytest.fixture()
def db_session(db_session_factory: sessionmaker[Session]) -> Generator[Session, None, None]:
    session = db_session_factory()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture()
def client(db_session_factory: sessionmaker[Session]) -> Generator[TestClient, None, None]:
    rate_limiter.clear()
    ai_service.clear_cache()
    reset_settings_cache()

    app = create_app()

    def override_get_db() -> Generator[Session, None, None]:
        db = db_session_factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()
    rate_limiter.clear()
    ai_service.clear_cache()


def register_and_get_csrf(
    client: TestClient,
    email: str = "user1@example.com",
    password: str = "StrongPass@2026",
) -> dict[str, object]:
    """Helper to register a user on a TestClient and return auth response + CSRF token."""
    resp = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": password,
            "confirm_password": password,
        },
    )
    assert resp.status_code == 201, resp.text
    return resp.json()
