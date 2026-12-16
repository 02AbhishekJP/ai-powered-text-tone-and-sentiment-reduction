"""Additional edge-case tests for Gemini API errors, pagination, caching, and payload limits."""

from __future__ import annotations

import os
from unittest.mock import patch

import requests
from fastapi.testclient import TestClient
from google.genai import errors as genai_errors

from app.core.config import reset_settings_cache
from app.services.ai_service import ai_service
from tests.conftest import (
    fake_gemini_response,
    make_ten_valid_texts,
    register_and_get_csrf,
)


def _make_genai_api_error(status_code: int, status_text: str, message: str) -> genai_errors.APIError:
    resp = requests.Response()
    resp.status_code = status_code
    resp._content = (
        f'{{"error": {{"code": {status_code}, "message": "{message}", "status": "{status_text}"}}}}'
    ).encode("utf-8")
    resp.headers["Content-Type"] = "application/json"
    return genai_errors.APIError(status_code, resp)


def test_gemini_provider_api_errors_mapped_safely(client: TestClient) -> None:
    auth_data = register_and_get_csrf(client, email="providererrs@example.com")
    csrf = str(auth_data["csrf_token"])

    # 429 RESOURCE_EXHAUSTED -> HTTP 429
    with patch(
        "google.genai.models.Models.generate_content",
        side_effect=_make_genai_api_error(429, "RESOURCE_EXHAUSTED", "Quota exceeded"),
    ):
        r429 = client.post(
            "/api/v1/submissions",
            json={"texts": make_ten_valid_texts()},
            headers={"X-CSRF-Token": csrf},
        )
    assert r429.status_code == 429

    # 401/403 API_KEY_INVALID -> HTTP 502 without leaking key
    with patch(
        "google.genai.models.Models.generate_content",
        side_effect=_make_genai_api_error(403, "PERMISSION_DENIED", "API_KEY_INVALID for test-gemini-api-key"),
    ):
        r502 = client.post(
            "/api/v1/submissions",
            json={"texts": make_ten_valid_texts()},
            headers={"X-CSRF-Token": csrf},
        )
    assert r502.status_code == 502
    assert "test-gemini-api-key" not in r502.text

    # 503 UNAVAILABLE -> HTTP 503
    with patch(
        "google.genai.models.Models.generate_content",
        side_effect=_make_genai_api_error(503, "UNAVAILABLE", "Model overloaded"),
    ):
        r503 = client.post(
            "/api/v1/submissions",
            json={"texts": make_ten_valid_texts()},
            headers={"X-CSRF-Token": csrf},
        )
    assert r503.status_code == 503


def test_history_pagination_returns_expected_pages(client: TestClient) -> None:
    auth_data = register_and_get_csrf(client, email="paginate@example.com")
    csrf = str(auth_data["csrf_token"])

    with patch(
        "google.genai.models.Models.generate_content",
        side_effect=[
            fake_gemini_response(f"Themes: Batch {i}. Tone: Neutral. Takeaways: Action {i}.")
            for i in range(1, 4)
        ],
    ):
        for i in range(1, 4):
            r = client.post(
                "/api/v1/submissions",
                json={"texts": make_ten_valid_texts(155 + i)},
                headers={"X-CSRF-Token": csrf},
            )
            assert r.status_code == 201

    p1 = client.get("/api/v1/submissions?page=1&page_size=2")
    assert p1.status_code == 200
    body1 = p1.json()
    assert body1["total"] == 3
    assert body1["total_pages"] == 2
    assert len(body1["items"]) == 2

    p2 = client.get("/api/v1/submissions?page=2&page_size=2")
    assert p2.status_code == 200
    body2 = p2.json()
    assert len(body2["items"]) == 1
    assert body2["items"][0]["id"] not in {x["id"] for x in body1["items"]}


def test_user_scoped_cache_avoids_duplicate_ai_calls_and_isolates_users(
    client: TestClient,
) -> None:
    prev_cache = os.environ.get("ENABLE_ANALYSIS_CACHE")
    try:
        os.environ["ENABLE_ANALYSIS_CACHE"] = "true"
        reset_settings_cache()
        ai_service.clear_cache()

        auth_a = register_and_get_csrf(client, email="cachea@example.com")
        csrf_a = str(auth_a["csrf_token"])
        texts = make_ten_valid_texts(165)

        with patch(
            "google.genai.models.Models.generate_content",
            return_value=fake_gemini_response("Themes: Cache A. Tone: Neutral. Takeaways: Fast."),
        ) as mock_a:
            r1 = client.post(
                "/api/v1/submissions",
                json={"texts": texts},
                headers={"X-CSRF-Token": csrf_a},
            )
            r2 = client.post(
                "/api/v1/submissions",
                json={"texts": texts},
                headers={"X-CSRF-Token": csrf_a},
            )
        assert r1.status_code == 201
        assert r2.status_code == 201
        assert mock_a.call_count == 1  # Second identical call by same user hit cache

        # User B with identical texts MUST NOT receive User A's cached output
        client.cookies.clear()
        auth_b = register_and_get_csrf(client, email="cacheb@example.com")
        csrf_b = str(auth_b["csrf_token"])
        with patch(
            "google.genai.models.Models.generate_content",
            return_value=fake_gemini_response("Themes: Cache B. Tone: Positive. Takeaways: Fresh."),
        ) as mock_b:
            rb = client.post(
                "/api/v1/submissions",
                json={"texts": texts},
                headers={"X-CSRF-Token": csrf_b},
            )
        assert rb.status_code == 201
        assert mock_b.call_count == 1
        assert "Cache B" in rb.json()["analysis"]
    finally:
        ai_service.clear_cache()
        if prev_cache is None:
            os.environ.pop("ENABLE_ANALYSIS_CACHE", None)
        else:
            os.environ["ENABLE_ANALYSIS_CACHE"] = prev_cache
        reset_settings_cache()


def test_oversized_payload_returns_413_with_cors_headers(client: TestClient) -> None:
    auth_data = register_and_get_csrf(client, email="sizelimit@example.com")
    csrf = str(auth_data["csrf_token"])

    huge_payload = {"texts": ["a" * 15000 for _ in range(10)]}
    resp = client.post(
        "/api/v1/submissions",
        json=huge_payload,
        headers={
            "Origin": "http://localhost:5173",
            "X-CSRF-Token": csrf,
        },
    )
    assert resp.status_code == 413
    assert resp.headers.get("access-control-allow-origin") == "http://localhost:5173"
