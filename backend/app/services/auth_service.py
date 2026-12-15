"""Authentication service implementing registration, login, and token revocation."""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import (
    TokenValidationError,
    create_access_token,
    decode_access_token,
    generate_csrf_token,
    hash_password,
    verify_password,
)
from app.models.user import User
from app.repositories.revoked_token_repository import revoked_token_repository
from app.repositories.user_repository import user_repository
from app.schemas.auth import LoginRequest, RegisterRequest


# Pre-computed dummy bcrypt hash used to equalize login latency when user email is absent
_DUMMY_HASH = "$2b$12$8K1p/a0dL1LXMIgoEDFrwOfMQcL5u7w4f8n9H3G8fW7dV7nZ5F8Qe"


@dataclass(frozen=True)
class AuthenticatedSession:
    """Result of a successful registration or login operation."""

    user: User
    access_token: str
    csrf_token: str
    expires_at: datetime


class AuthService:
    """Coordinates user registration, authentication, and session revocation."""

    def register(self, db: Session, payload: RegisterRequest) -> AuthenticatedSession:
        existing = user_repository.get_by_email(db, payload.email)
        if existing is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email address already exists.",
            )

        password_hash = hash_password(payload.password)
        try:
            user = user_repository.create(db, email=payload.email, password_hash=password_hash)
        except IntegrityError as exc:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email address already exists.",
            ) from exc

        token, _jti, expires_at = create_access_token(user.id, user.email)
        csrf_token = generate_csrf_token()
        return AuthenticatedSession(
            user=user,
            access_token=token,
            csrf_token=csrf_token,
            expires_at=expires_at,
        )

    def login(self, db: Session, payload: LoginRequest) -> AuthenticatedSession:
        user = user_repository.get_by_email(db, payload.email)
        if user is None:
            verify_password(payload.password, _DUMMY_HASH)
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password.",
            )

        if not verify_password(payload.password, user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password.",
            )

        token, _jti, expires_at = create_access_token(user.id, user.email)
        csrf_token = generate_csrf_token()
        return AuthenticatedSession(
            user=user,
            access_token=token,
            csrf_token=csrf_token,
            expires_at=expires_at,
        )

    def logout(self, db: Session, access_token: str | None) -> None:
        if not access_token:
            return
        try:
            payload = decode_access_token(access_token)
        except TokenValidationError:
            return

        jti = str(payload["jti"])
        user_id = uuid.UUID(str(payload["sub"]))
        expires_at = datetime.fromtimestamp(int(payload["exp"]), tz=timezone.utc)
        revoked_token_repository.revoke(db, jti=jti, user_id=user_id, expires_at=expires_at)

    def authenticate_token(self, db: Session, access_token: str) -> User:
        try:
            payload = decode_access_token(access_token)
        except TokenValidationError as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=str(exc),
            ) from exc

        jti = str(payload["jti"])
        if revoked_token_repository.is_revoked(db, jti):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session has been logged out. Please sign in again.",
            )

        user_id = uuid.UUID(str(payload["sub"]))
        user = user_repository.get_by_id(db, user_id)
        if user is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authenticated user account no longer exists.",
            )

        return user


auth_service = AuthService()
