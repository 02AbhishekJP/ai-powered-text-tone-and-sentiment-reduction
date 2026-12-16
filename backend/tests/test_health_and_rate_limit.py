"""Health check, security headers, and rate-limiting tests."""

from __future__ import annotations

import os
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.core.config import reset_settings_cache
from tests.conftest import (
    fake_gemini_response,
    make_ten_valid_texts,
    register_and_get_csrf,
)


def test_health_endpoint_and_security_headers(client: TestClient) -> None:
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["database"] == "connected"
    assert body["ai_configured"] is True

    assert resp.headers.get("x-content-type-options") == "nosniff"
    assert resp.headers.get("x-frame-options") == "DENY"


def test_root_endpoint_serves_html_for_browsers_and_json_for_api_clients(
    client: TestClient,
) -> None:
    json_resp = client.get("/", headers={"Accept": "application/json"})
    assert json_resp.status_code == 200
    assert json_resp.json()["service"] == "TextAnalyzer AI"

    html_resp = client.get("/", headers={"Accept": "text/html"})
    assert html_resp.status_code == 200
    assert "text/html" in html_resp.headers.get("content-type", "")
    assert "Open TextAnalyzer AI Web App" in html_resp.text
    assert "/docs" in html_resp.text


def test_cors_normalizes_mixed_case_origin_hostnames() -> None:
    prev_cors = os.environ.get("CORS_ORIGINS")
    try:
        os.environ["CORS_ORIGINS"] = "https://02AbhishekJP.github.io"
        reset_settings_cache()
        from app.main import create_app

        test_app = create_app()
        with TestClient(test_app) as tc:
            resp = tc.options(
                "/api/v1/auth/login",
                headers={
                    "Origin": "https://02abhishekjp.github.io",
                    "Access-Control-Request-Method": "POST",
                },
            )
            assert resp.status_code == 200
            assert resp.headers.get("access-control-allow-origin") == "https://02abhishekjp.github.io"
    finally:
        if prev_cors is None:
            os.environ.pop("CORS_ORIGINS", None)
        else:
            os.environ["CORS_ORIGINS"] = prev_cors
        reset_settings_cache()


def test_openapi_swagger_docs_available(client: TestClient) -> None:
    docs_resp = client.get("/docs")
    assert docs_resp.status_code == 200

    schema_resp = client.get("/openapi.json")
    assert schema_resp.status_code == 200
    openapi = schema_resp.json()
    assert "/api/v1/auth/register" in openapi["paths"]
    assert "/api/v1/auth/login" in openapi["paths"]
    assert "/api/v1/submissions" in openapi["paths"]
    assert "/health" in openapi["paths"]


def test_rate_limiting_returns_429_on_excessive_auth_and_ai_calls(client: TestClient) -> None:
    prev_auth = os.environ.get("RATE_LIMIT_AUTH_REQUESTS")
    prev_ai = os.environ.get("RATE_LIMIT_AI_REQUESTS")
    try:
        os.environ["RATE_LIMIT_AUTH_REQUESTS"] = "3"
        os.environ["RATE_LIMIT_AI_REQUESTS"] = "2"
        reset_settings_cache()

        # 3 auth calls allowed (1 register + 2 failed logins), 4th returns 429
        auth_data = register_and_get_csrf(client, email="ratelimit@example.com")
        csrf = str(auth_data["csrf_token"])

        assert (
            client.post(
                "/api/v1/auth/login",
                json={"email": "ratelimit@example.com", "password": "WrongPassword@1"},
            ).status_code
            == 401
        )
        assert (
            client.post(
                "/api/v1/auth/login",
                json={"email": "ratelimit@example.com", "password": "WrongPassword@2"},
            ).status_code
            == 401
        )
        blocked_auth = client.post(
            "/api/v1/auth/login",
            json={"email": "ratelimit@example.com", "password": "WrongPassword@3"},
        )
        assert blocked_auth.status_code == 429
        assert "retry-after" in {k.lower(): v for k, v in blocked_auth.headers.items()}

        # 2 AI calls allowed, 3rd returns 429
        with patch(
            "google.genai.models.Models.generate_content",
            return_value=fake_gemini_response("Themes: Ok. Tone: Positive. Takeaways: Ship fast."),
        ):
            assert (
                client.post(
                    "/api/v1/submissions",
                    json={"texts": make_ten_valid_texts()},
                    headers={"X-CSRF-Token": csrf},
                ).status_code
                == 201
            )
            assert (
                client.post(
                    "/api/v1/submissions",
                    json={"texts": make_ten_valid_texts()},
                    headers={"X-CSRF-Token": csrf},
                ).status_code
                == 201
            )
            blocked_ai = client.post(
                "/api/v1/submissions",
                json={"texts": make_ten_valid_texts()},
                headers={"X-CSRF-Token": csrf},
            )
            assert blocked_ai.status_code == 429
    finally:
        if prev_auth is None:
            os.environ.pop("RATE_LIMIT_AUTH_REQUESTS", None)
        else:
            os.environ["RATE_LIMIT_AUTH_REQUESTS"] = prev_auth
        if prev_ai is None:
            os.environ.pop("RATE_LIMIT_AI_REQUESTS", None)
        else:
            os.environ["RATE_LIMIT_AI_REQUESTS"] = prev_ai
        reset_settings_cache()
