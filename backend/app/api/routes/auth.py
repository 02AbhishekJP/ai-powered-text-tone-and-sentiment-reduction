"""Authentication API routes: register, login, logout, and profile."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request, Response, Security, status
from sqlalchemy.orm import Session

from app.api.dependencies import (
    bearer_scheme,
    cookie_scheme,
    csrf_header_scheme,
    enforce_auth_rate_limit,
    extract_auth_token,
    get_current_user,
    verify_csrf_for_cookie_mutation,
)
from app.core.config import get_settings
from app.core.security import generate_csrf_token
from app.database import get_db
from app.models.user import User
from app.schemas.auth import AuthResponse, LoginRequest, RegisterRequest, UserResponse
from app.schemas.common import ErrorResponse, MessageResponse
from app.services.auth_service import AuthenticatedSession, auth_service

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _set_auth_cookies(response: Response, session: AuthenticatedSession) -> None:
    settings = get_settings()
    max_age = settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60
    cookie_kwargs: dict[str, object] = {
        "max_age": max_age,
        "path": "/",
        "samesite": settings.COOKIE_SAMESITE,
        "secure": bool(settings.COOKIE_SECURE),
    }
    if settings.COOKIE_DOMAIN:
        cookie_kwargs["domain"] = settings.COOKIE_DOMAIN

    response.set_cookie(
        key=settings.COOKIE_ACCESS_NAME,
        value=session.access_token,
        httponly=True,
        **cookie_kwargs,
    )
    response.set_cookie(
        key=settings.COOKIE_CSRF_NAME,
        value=session.csrf_token,
        httponly=False,
        **cookie_kwargs,
    )


def _clear_auth_cookies(response: Response) -> None:
    settings = get_settings()
    delete_kwargs: dict[str, object] = {
        "path": "/",
        "samesite": settings.COOKIE_SAMESITE,
        "secure": bool(settings.COOKIE_SECURE),
    }
    if settings.COOKIE_DOMAIN:
        delete_kwargs["domain"] = settings.COOKIE_DOMAIN

    response.delete_cookie(key=settings.COOKIE_ACCESS_NAME, **delete_kwargs)
    response.delete_cookie(key=settings.COOKIE_CSRF_NAME, **delete_kwargs)


@router.post(
    "/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new user account",
    description=(
        "Creates a new user with bcrypt-hashed password, sets an HttpOnly JWT cookie "
        "plus a CSRF cookie, and returns user profile metadata."
    ),
    responses={
        409: {"model": ErrorResponse, "description": "Email address already registered"},
        422: {"model": ErrorResponse, "description": "Invalid email or weak password"},
        429: {"model": ErrorResponse, "description": "Too many authentication attempts"},
    },
    dependencies=[Depends(enforce_auth_rate_limit)],
)
def register(
    payload: RegisterRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthResponse:
    session = auth_service.register(db, payload)
    _set_auth_cookies(response, session)
    return AuthResponse(
        message="Account created successfully.",
        user=UserResponse.model_validate(session.user),
        csrf_token=session.csrf_token,
        expires_at=session.expires_at,
    )


@router.post(
    "/login",
    response_model=AuthResponse,
    status_code=status.HTTP_200_OK,
    summary="Authenticate user and start session",
    description=(
        "Verifies user credentials and issues an HttpOnly JWT cookie (`access_token`) "
        "alongside a double-submit CSRF token (`csrf_token`)."
    ),
    responses={
        401: {"model": ErrorResponse, "description": "Invalid email or password"},
        422: {"model": ErrorResponse, "description": "Validation error"},
        429: {"model": ErrorResponse, "description": "Too many login attempts"},
    },
    dependencies=[Depends(enforce_auth_rate_limit)],
)
def login(
    payload: LoginRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthResponse:
    session = auth_service.login(db, payload)
    _set_auth_cookies(response, session)
    return AuthResponse(
        message="Signed in successfully.",
        user=UserResponse.model_validate(session.user),
        csrf_token=session.csrf_token,
        expires_at=session.expires_at,
    )


@router.post(
    "/logout",
    response_model=MessageResponse,
    status_code=status.HTTP_200_OK,
    summary="Log out and revoke active JWT session",
    description=(
        "Revokes the active JWT identifier on the server and clears authentication "
        "and CSRF cookies. Cookie-authenticated calls must include `X-CSRF-Token`."
    ),
    responses={
        403: {"model": ErrorResponse, "description": "Missing or invalid CSRF token"},
    },
)
def logout(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    cookie_token: str | None = Security(cookie_scheme),
    bearer=Security(bearer_scheme),
    csrf_header: str | None = Security(csrf_header_scheme),
) -> MessageResponse:
    token, source = extract_auth_token(request, cookie_token, bearer)
    if token and source == "cookie":
        verify_csrf_for_cookie_mutation(request, csrf_header)

    auth_service.logout(db, token)
    _clear_auth_cookies(response)
    return MessageResponse(message="Logged out successfully.")


@router.get(
    "/me",
    response_model=AuthResponse,
    status_code=status.HTTP_200_OK,
    summary="Get current authenticated user profile",
    description="Returns the authenticated user's profile and active CSRF token.",
    responses={
        401: {"model": ErrorResponse, "description": "Not authenticated or session expired"},
    },
)
def get_me(
    request: Request,
    response: Response,
    current_user: User = Depends(get_current_user),
) -> AuthResponse:
    settings = get_settings()
    csrf_token = request.cookies.get(settings.COOKIE_CSRF_NAME)
    if not csrf_token:
        csrf_token = generate_csrf_token()
        response.set_cookie(
            key=settings.COOKIE_CSRF_NAME,
            value=csrf_token,
            httponly=False,
            max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            path="/",
            samesite=settings.COOKIE_SAMESITE,
            secure=bool(settings.COOKIE_SECURE),
        )

    return AuthResponse(
        message="Authenticated session active.",
        user=UserResponse.model_validate(current_user),
        csrf_token=csrf_token,
        expires_at=None,
    )
