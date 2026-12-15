"""AI integration, strict <=100-word enforcement, and error handling tests."""

from __future__ import annotations

import os
from unittest.mock import patch

import requests
from fastapi.testclient import TestClient

from app.core.config import reset_settings_cache
from app.models.submission import Submission
from app.utils.word_counter import count_words, truncate_to_word_limit
from tests.conftest import (
    fake_gemini_response,
    make_ten_valid_texts,
    make_words,
    register_and_get_csrf,
)


def test_word_counter_and_truncation_edge_cases() -> None:
    assert count_words("") == 0
    assert count_words("   \n\t ") == 0
    assert count_words("one   two\nthree\tfour") == 4

    long_text = "Themes: " + make_words(125, prefix="insight")
    truncated = truncate_to_word_limit(long_text, max_words=100)
    assert 1 <= count_words(truncated) <= 100
    assert truncated.endswith(".")


def test_ai_response_exactly_100_words_accepted_verbatim(client: TestClient) -> None:
    auth_data = register_and_get_csrf(client, email="exact100@example.com")
    csrf = str(auth_data["csrf_token"])

    exact_100 = make_words(100, prefix="word")
    assert count_words(exact_100) == 100

    with patch(
        "google.genai.models.Models.generate_content",
        return_value=fake_gemini_response(exact_100),
    ) as mock_gen:
        resp = client.post(
            "/api/v1/submissions",
            json={"texts": make_ten_valid_texts()},
            headers={"X-CSRF-Token": csrf},
        )

    assert resp.status_code == 201
    assert mock_gen.call_count == 1
    assert resp.json()["analysis_word_count"] == 100
    assert resp.json()["analysis"] == exact_100


def test_ai_response_over_100_words_shortened_via_bounded_retry(client: TestClient) -> None:
    auth_data = register_and_get_csrf(client, email="shorten@example.com")
    csrf = str(auth_data["csrf_token"])

    overlong_135 = make_words(135, prefix="verbose")
    shortened_72 = (
        "Themes: " + make_words(20, prefix="theme") + " "
        "Tone: " + make_words(20, prefix="tone") + " "
        "Takeaways: " + make_words(29, prefix="action")
    )
    assert count_words(shortened_72) == 72

    with patch(
        "google.genai.models.Models.generate_content",
        side_effect=[fake_gemini_response(overlong_135), fake_gemini_response(shortened_72)],
    ) as mock_gen:
        resp = client.post(
            "/api/v1/submissions",
            json={"texts": make_ten_valid_texts()},
            headers={"X-CSRF-Token": csrf},
        )

    assert resp.status_code == 201
    assert mock_gen.call_count == 2
    assert resp.json()["analysis_word_count"] == 72


def test_ai_response_over_100_words_truncates_safely_if_shortening_still_long(
    client: TestClient,
) -> None:
    auth_data = register_and_get_csrf(client, email="truncate@example.com")
    csrf = str(auth_data["csrf_token"])

    overlong_150 = make_words(150, prefix="verbose")
    still_overlong_115 = make_words(115, prefix="condensed")

    with patch(
        "google.genai.models.Models.generate_content",
        side_effect=[
            fake_gemini_response(overlong_150),
            fake_gemini_response(still_overlong_115),
        ],
    ):
        resp = client.post(
            "/api/v1/submissions",
            json={"texts": make_ten_valid_texts()},
            headers={"X-CSRF-Token": csrf},
        )

    assert resp.status_code == 201
    assert 1 <= resp.json()["analysis_word_count"] <= 100
    assert count_words(resp.json()["analysis"]) <= 100


def test_ai_timeout_network_empty_and_missing_key_handled_safely(
    client: TestClient, db_session
) -> None:
    auth_data = register_and_get_csrf(client, email="aierrors@example.com")
    csrf = str(auth_data["csrf_token"])

    # Timeout -> 504
    with patch(
        "google.genai.models.Models.generate_content",
        side_effect=requests.exceptions.Timeout("Timed out"),
    ):
        timeout_resp = client.post(
            "/api/v1/submissions",
            json={"texts": make_ten_valid_texts()},
            headers={"X-CSRF-Token": csrf},
        )
    assert timeout_resp.status_code == 504

    # Network connection error -> 502
    with patch(
        "google.genai.models.Models.generate_content",
        side_effect=requests.exceptions.ConnectionError("DNS error"),
    ):
        net_resp = client.post(
            "/api/v1/submissions",
            json={"texts": make_ten_valid_texts()},
            headers={"X-CSRF-Token": csrf},
        )
    assert net_resp.status_code == 502

    # Empty AI output -> 502
    with patch(
        "google.genai.models.Models.generate_content",
        return_value=fake_gemini_response("   "),
    ):
        empty_resp = client.post(
            "/api/v1/submissions",
            json={"texts": make_ten_valid_texts()},
            headers={"X-CSRF-Token": csrf},
        )
    assert empty_resp.status_code == 502

    # Missing Gemini API key -> 503 without exposing secret info
    previous_key = os.environ.get("GEMINI_API_KEY", "")
    try:
        os.environ["GEMINI_API_KEY"] = ""
        reset_settings_cache()
        missing_key_resp = client.post(
            "/api/v1/submissions",
            json={"texts": make_ten_valid_texts()},
            headers={"X-CSRF-Token": csrf},
        )
        assert missing_key_resp.status_code == 503
    finally:
        os.environ["GEMINI_API_KEY"] = previous_key
        reset_settings_cache()

    # Verify zero failed submissions leaked into DB
    assert db_session.query(Submission).count() == 0
