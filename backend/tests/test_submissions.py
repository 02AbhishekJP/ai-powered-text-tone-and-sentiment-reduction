"""Submission validation, persistence, history, and cross-user isolation tests."""

from __future__ import annotations

from unittest.mock import patch
import uuid

from fastapi.testclient import TestClient
from sqlalchemy.exc import SQLAlchemyError

from app.models.submission import Submission, SubmissionText
from tests.conftest import (
    fake_gemini_response,
    make_ten_valid_texts,
    make_words,
    register_and_get_csrf,
)


VALID_SUMMARY = (
    "Themes: Delivery delays and packaging gaps contrasted with solid product quality. "
    "Tone: Constructively critical yet appreciative. "
    "Takeaways: Reinforce shipping protection, automate delay alerts, and accelerate refunds."
)


def _mock_generate_content(**kwargs):
    return fake_gemini_response(VALID_SUMMARY)


def test_submission_rejects_fewer_and_more_than_ten_texts(client: TestClient) -> None:
    auth_data = register_and_get_csrf(client, email="countcheck@example.com")
    csrf = str(auth_data["csrf_token"])

    fewer = client.post(
        "/api/v1/submissions",
        json={"texts": make_ten_valid_texts()[:9]},
        headers={"X-CSRF-Token": csrf},
    )
    assert fewer.status_code == 422

    more = client.post(
        "/api/v1/submissions",
        json={"texts": make_ten_valid_texts() + [make_words(160)]},
        headers={"X-CSRF-Token": csrf},
    )
    assert more.status_code == 422


def test_submission_rejects_empty_whitespace_149_and_251_words(client: TestClient) -> None:
    auth_data = register_and_get_csrf(client, email="bounds@example.com")
    csrf = str(auth_data["csrf_token"])

    # Empty field
    texts_empty = make_ten_valid_texts()
    texts_empty[0] = ""
    resp_empty = client.post(
        "/api/v1/submissions",
        json={"texts": texts_empty},
        headers={"X-CSRF-Token": csrf},
    )
    assert resp_empty.status_code == 422

    # Whitespace-only field
    texts_ws = make_ten_valid_texts()
    texts_ws[2] = "   \n\t   "
    resp_ws = client.post(
        "/api/v1/submissions",
        json={"texts": texts_ws},
        headers={"X-CSRF-Token": csrf},
    )
    assert resp_ws.status_code == 422

    # 149 words
    texts_149 = make_ten_valid_texts()
    texts_149[4] = make_words(149)
    resp_149 = client.post(
        "/api/v1/submissions",
        json={"texts": texts_149},
        headers={"X-CSRF-Token": csrf},
    )
    assert resp_149.status_code == 422

    # 251 words
    texts_251 = make_ten_valid_texts()
    texts_251[9] = make_words(251)
    resp_251 = client.post(
        "/api/v1/submissions",
        json={"texts": texts_251},
        headers={"X-CSRF-Token": csrf},
    )
    assert resp_251.status_code == 422


def test_submission_accepts_exact_150_and_250_word_boundaries(client: TestClient) -> None:
    auth_data = register_and_get_csrf(client, email="exactbounds@example.com")
    csrf = str(auth_data["csrf_token"])

    texts = [make_words(150, prefix=f"min{i}_") for i in range(5)] + [
        make_words(250, prefix=f"max{i}_") for i in range(5)
    ]

    with patch("google.genai.models.Models.generate_content", side_effect=_mock_generate_content):
        resp = client.post(
            "/api/v1/submissions",
            json={"texts": texts},
            headers={"X-CSRF-Token": csrf},
        )

    assert resp.status_code == 201, resp.text
    payload = resp.json()
    assert payload["text_count"] == 10
    assert payload["total_input_words"] == 5 * 150 + 5 * 250
    assert payload["analysis_word_count"] <= 100
    assert len(payload["texts"]) == 10
    assert payload["texts"][0]["word_count"] == 150
    assert payload["texts"][9]["word_count"] == 250


def test_submission_history_search_sort_and_detail_retrieval(client: TestClient) -> None:
    auth_data = register_and_get_csrf(client, email="history@example.com")
    csrf = str(auth_data["csrf_token"])

    first_summary = "Themes: Checkout usability issues. Tone: Neutral. Takeaways: Simplify mobile forms."
    second_summary = "Themes: Packaging durability concerns. Tone: Frustrated. Takeaways: Upgrade cartons."

    with patch(
        "google.genai.models.Models.generate_content",
        side_effect=[fake_gemini_response(first_summary), fake_gemini_response(second_summary)],
    ):
        r1 = client.post(
            "/api/v1/submissions",
            json={"texts": make_ten_valid_texts(160)},
            headers={"X-CSRF-Token": csrf},
        )
        r2 = client.post(
            "/api/v1/submissions",
            json={"texts": make_ten_valid_texts(170)},
            headers={"X-CSRF-Token": csrf},
        )

    assert r1.status_code == 201
    assert r2.status_code == 201
    id1 = r1.json()["id"]
    id2 = r2.json()["id"]

    # Default newest sort
    list_newest = client.get("/api/v1/submissions?sort=newest")
    assert list_newest.status_code == 200
    items_newest = list_newest.json()["items"]
    assert len(items_newest) == 2
    assert items_newest[0]["id"] == id2

    # Oldest sort
    list_oldest = client.get("/api/v1/submissions?sort=oldest")
    assert list_oldest.status_code == 200
    assert list_oldest.json()["items"][0]["id"] == id1

    # Search filter
    search_resp = client.get("/api/v1/submissions?search=Packaging")
    assert search_resp.status_code == 200
    assert search_resp.json()["total"] == 1
    assert search_resp.json()["items"][0]["id"] == id2

    # Retrieve full details
    detail_resp = client.get(f"/api/v1/submissions/{id1}")
    assert detail_resp.status_code == 200
    assert len(detail_resp.json()["texts"]) == 10
    assert detail_resp.json()["analysis"] == first_summary


def test_cross_user_history_isolation_enforced(client: TestClient) -> None:
    auth_a = register_and_get_csrf(client, email="usera@example.com")
    csrf_a = str(auth_a["csrf_token"])

    with patch("google.genai.models.Models.generate_content", side_effect=_mock_generate_content):
        created_a = client.post(
            "/api/v1/submissions",
            json={"texts": make_ten_valid_texts()},
            headers={"X-CSRF-Token": csrf_a},
        )
    assert created_a.status_code == 201
    sub_a_id = created_a.json()["id"]

    # Switch session to User B
    client.cookies.clear()
    register_and_get_csrf(client, email="userb@example.com")

    list_b = client.get("/api/v1/submissions")
    assert list_b.status_code == 200
    assert list_b.json()["total"] == 0

    forbidden_b = client.get(f"/api/v1/submissions/{sub_a_id}")
    assert forbidden_b.status_code == 403

    not_found_resp = client.get(f"/api/v1/submissions/{uuid.uuid4()}")
    assert not_found_resp.status_code == 404


def test_database_transaction_failure_stores_no_partial_records(
    client: TestClient, db_session
) -> None:
    auth_data = register_and_get_csrf(client, email="dberror@example.com")
    csrf = str(auth_data["csrf_token"])

    with patch("google.genai.models.Models.generate_content", side_effect=_mock_generate_content):
        with patch(
            "app.repositories.submission_repository.submission_repository.create_atomic",
            side_effect=SQLAlchemyError("Simulated DB commit failure"),
        ):
            resp = client.post(
                "/api/v1/submissions",
                json={"texts": make_ten_valid_texts()},
                headers={"X-CSRF-Token": csrf},
            )

    assert resp.status_code == 500
    assert db_session.query(Submission).count() == 0
    assert db_session.query(SubmissionText).count() == 0
