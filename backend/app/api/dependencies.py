"""FastAPI dependencies for authentication, CSRF verification, and rate limiting."""

from __future__ import annotations

from fastapi import Depends, HTTPException, Request, Security, status
from fastapi.security import APIKeyCookie, APIKeyHeader, HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.rate_limiter import get_client_ip, rate_limiter
from app.core.security import verify_csrf_token
from app.database import get_db
from app.models.user import User
from app.services.auth_service import auth_service

cookie_scheme = APIKeyCookie(
    name="access_token",
    auto_error=False,
    scheme_name="CookieAuth",
    description="HttpOnly JWT access token cookie set automatically on login/register.",
)
csrf_header_scheme = APIKeyHeader(
    name="X-CSRF-Token",
    auto_error=False,
    scheme_name="CsrfHeader",
    description="CSRF token returned in login/register/me responses (required for cookie-authenticated POST/PUT/PATCH/DELETE).",
)
bearer_scheme = HTTPBearer(
    auto_error=False,
    scheme_name="BearerAuth",
    description="Optional Authorization: Bearer <JWT> header for non-browser API clients.",
)


def extract_auth_token(
    request: Request,
    cookie_token: str | None = Security(cookie_scheme),
    bearer: HTTPAuthorizationCredentials | None = Security(bearer_scheme),
) -> tuple[str | None, str]:
    """Return ``(token, auth_source)`` where ``auth_source`` is 'cookie', 'bearer', or 'none'."""
    if bearer and bearer.credentials:
        return bearer.credentials, "bearer"
    settings = get_settings()
    token = cookie_token or request.cookies.get(settings.COOKIE_ACCESS_NAME)
    if token:
        return token, "cookie"
    return None, "none"


def verify_csrf_for_cookie_mutation(
    request: Request,
    csrf_header: str | None = Security(csrf_header_scheme),
) -> None:
    """Enforce double-submit CSRF protection on cookie-authenticated state-changing requests."""
    settings = get_settings()
    csrf_cookie = request.cookies.get(settings.COOKIE_CSRF_NAME)
    if not verify_csrf_token(csrf_cookie, csrf_header):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Missing or invalid CSRF token. Include X-CSRF-Token matching your session.",
        )


def get_current_user(
    request: Request,
    db: Session = Depends(get_db),
    cookie_token: str | None = Security(cookie_scheme),
    bearer: HTTPAuthorizationCredentials | None = Security(bearer_scheme),
) -> User:
    """Authenticate the current user from HttpOnly JWT cookie or Bearer header."""
    token, _source = extract_auth_token(request, cookie_token, bearer)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please sign in.",
        )
    return auth_service.authenticate_token(db, token)


def get_current_user_with_csrf(
    request: Request,
    db: Session = Depends(get_db),
    cookie_token: str | None = Security(cookie_scheme),
    bearer: HTTPAuthorizationCredentials | None = Security(bearer_scheme),
    csrf_header: str | None = Security(csrf_header_scheme),
) -> User:
    """Authenticate current user and enforce CSRF protection when using cookie auth."""
    token, source = extract_auth_token(request, cookie_token, bearer)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please sign in.",
        )

    if source == "cookie":
        verify_csrf_for_cookie_mutation(request, csrf_header)

    return auth_service.authenticate_token(db, token)


def enforce_auth_rate_limit(request: Request) -> None:
    """Apply sliding-window rate limit on authentication endpoints."""
    settings = get_settings()
    ip = get_client_ip(request)
    rate_limiter.check(
        key=f"auth:{ip}",
        max_requests=settings.RATE_LIMIT_AUTH_REQUESTS,
        window_seconds=settings.RATE_LIMIT_AUTH_WINDOW_SECONDS,
    )


def enforce_ai_rate_limit(
    request: Request,
    current_user: User = Depends(get_current_user_with_csrf),
) -> User:
    """Apply sliding-window rate limit per user for AI generation endpoints."""
    settings = get_settings()
    ip = get_client_ip(request)
    rate_limiter.check(
        key=f"ai:{current_user.id}:{ip}",
        max_requests=settings.RATE_LIMIT_AI_REQUESTS,
        window_seconds=settings.RATE_LIMIT_AI_WINDOW_SECONDS,
    )
    return current_user
