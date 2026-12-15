"""Authentication, authorization, logout revocation, and session expiration tests."""

from __future__ import annotations

from datetime import timedelta
import uuid

from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.models.user import User
from tests.conftest import make_ten_valid_texts, register_and_get_csrf


def test_register_success_sets_httponly_cookie_and_hides_password(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "email": "Analyst@Company.com",
            "password": "ValidPassword@2026",
            "confirm_password": "ValidPassword@2026",
        },
    )
    assert response.status_code == 201
    data = response.json()
    assert data["user"]["email"] == "analyst@company.com"
    assert "password" not in data["user"]
    assert "password_hash" not in data["user"]
    assert "access_token" not in data
    assert data["csrf_token"]

    set_cookie_headers = response.headers.get_list("set-cookie")
    joined_cookies = "\n".join(set_cookie_headers).lower()
    assert "access_token=" in joined_cookies
    assert "httponly" in joined_cookies
    assert "csrf_token=" in joined_cookies


def test_register_duplicate_email_returns_409(client: TestClient) -> None:
    register_and_get_csrf(client, email="duplicate@example.com")
    response = client.post(
        "/api/v1/auth/register",
        json={
            "email": "DUPLICATE@example.com",
            "password": "ValidPassword@2026",
            "confirm_password": "ValidPassword@2026",
        },
    )
    assert response.status_code == 409
    assert "already exists" in response.json()["detail"].lower()


def test_register_weak_password_and_mismatch_rejected(client: TestClient) -> None:
    weak_resp = client.post(
        "/api/v1/auth/register",
        json={
            "email": "weak@example.com",
            "password": "short",
            "confirm_password": "short",
        },
    )
    assert weak_resp.status_code == 422

    mismatch_resp = client.post(
        "/api/v1/auth/register",
        json={
            "email": "mismatch@example.com",
            "password": "ValidPassword@2026",
            "confirm_password": "DifferentPassword@2026",
        },
    )
    assert mismatch_resp.status_code == 422


def test_login_invalid_credentials_returns_401(client: TestClient) -> None:
    register_and_get_csrf(client, email="realuser@example.com", password="StrongPass@2026")

    wrong_pw = client.post(
        "/api/v1/auth/login",
        json={"email": "realuser@example.com", "password": "WrongPassword@2026"},
    )
    assert wrong_pw.status_code == 401

    unknown_user = client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@example.com", "password": "StrongPass@2026"},
    )
    assert unknown_user.status_code == 401


def test_login_success_and_me_profile(client: TestClient) -> None:
    register_and_get_csrf(client, email="member@example.com", password="StrongPass@2026")
    client.cookies.clear()

    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": "member@example.com", "password": "StrongPass@2026"},
    )
    assert login_resp.status_code == 200
    assert login_resp.json()["user"]["email"] == "member@example.com"

    me_resp = client.get("/api/v1/auth/me")
    assert me_resp.status_code == 200
    assert me_resp.json()["user"]["email"] == "member@example.com"


def test_unauthorized_requests_rejected(client: TestClient) -> None:
    submit_resp = client.post(
        "/api/v1/submissions",
        json={"texts": make_ten_valid_texts()},
    )
    assert submit_resp.status_code == 401

    history_resp = client.get("/api/v1/submissions")
    assert history_resp.status_code == 401

    detail_resp = client.get(f"/api/v1/submissions/{uuid.uuid4()}")
    assert detail_resp.status_code == 401


def test_cookie_auth_requires_valid_csrf_header_on_mutations(client: TestClient) -> None:
    register_and_get_csrf(client, email="csrf@example.com")

    missing_csrf = client.post(
        "/api/v1/submissions",
        json={"texts": make_ten_valid_texts()},
    )
    assert missing_csrf.status_code == 403

    invalid_csrf = client.post(
        "/api/v1/submissions",
        json={"texts": make_ten_valid_texts()},
        headers={"X-CSRF-Token": "forged-token"},
    )
    assert invalid_csrf.status_code == 403


def test_logout_revokes_token_and_clears_session(client: TestClient) -> None:
    auth_data = register_and_get_csrf(client, email="logout@example.com")
    csrf = str(auth_data["csrf_token"])
    issued_access_cookie = client.cookies.get("access_token")
    assert issued_access_cookie

    logout_resp = client.post(
        "/api/v1/auth/logout",
        headers={"X-CSRF-Token": csrf},
    )
    assert logout_resp.status_code == 200

    # Protected endpoints fail after logout
    assert client.get("/api/v1/auth/me").status_code == 401
    assert client.get("/api/v1/submissions").status_code == 401

    # Replaying the exact old JWT token is blocked due to server-side jti revocation
    replay_resp = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {issued_access_cookie}"},
    )
    assert replay_resp.status_code == 401


def test_expired_jwt_session_rejected(client: TestClient, db_session) -> None:
    register_and_get_csrf(client, email="expired@example.com")
    user = db_session.query(User).filter(User.email == "expired@example.com").one()

    expired_token, _jti, _exp = create_access_token(
        user_id=user.id,
        email=user.email,
        expires_delta=timedelta(seconds=-10),
    )

    client.cookies.clear()
    resp = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {expired_token}"},
    )
    assert resp.status_code == 401
