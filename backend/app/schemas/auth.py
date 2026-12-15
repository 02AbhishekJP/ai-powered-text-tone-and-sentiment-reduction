"""Authentication request and response Pydantic schemas."""

from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.utils.validators import validate_email_format, validate_password_strength


class RegisterRequest(BaseModel):
    """Payload for registering a new user account."""

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "email": "analyst@company.com",
                "password": "StrongPassword@2026",
                "confirm_password": "StrongPassword@2026",
            }
        }
    )

    email: str = Field(..., max_length=255, description="User email address.")
    password: str = Field(
        ...,
        min_length=8,
        max_length=128,
        description="Minimum 8 chars with uppercase, lowercase, digit, and special char.",
    )
    confirm_password: str = Field(
        ...,
        min_length=8,
        max_length=128,
        description="Must match password.",
    )

    @field_validator("email")
    @classmethod
    def _validate_email(cls, value: str) -> str:
        return validate_email_format(value)

    @field_validator("password")
    @classmethod
    def _validate_password(cls, value: str) -> str:
        return validate_password_strength(value)

    @model_validator(mode="after")
    def _validate_passwords_match(self) -> "RegisterRequest":
        if self.password != self.confirm_password:
            raise ValueError("Password and confirm password do not match.")
        return self


class LoginRequest(BaseModel):
    """Payload for authenticating an existing user."""

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "email": "analyst@company.com",
                "password": "StrongPassword@2026",
            }
        }
    )

    email: str = Field(..., max_length=255, description="Registered user email address.")
    password: str = Field(..., min_length=1, max_length=128, description="Account password.")

    @field_validator("email")
    @classmethod
    def _validate_email(cls, value: str) -> str:
        return validate_email_format(value)


class UserResponse(BaseModel):
    """Public user profile representation (never includes password hashes)."""

    model_config = ConfigDict(
        from_attributes=True,
        json_schema_extra={
            "example": {
                "id": "550e8400-e29b-41d4-a716-446655440000",
                "email": "analyst@company.com",
                "created_at": "2026-12-15T10:00:00Z",
            }
        },
    )

    id: uuid.UUID
    email: str
    created_at: datetime


class AuthResponse(BaseModel):
    """Response returned on successful login, registration, or session check.

    Note: The JWT access token is stored strictly in an HttpOnly cookie and is
    never returned in JSON payloads. ``csrf_token`` should be sent back in the
    ``X-CSRF-Token`` header for state-changing requests.
    """

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "message": "Login successful.",
                "user": {
                    "id": "550e8400-e29b-41d4-a716-446655440000",
                    "email": "analyst@company.com",
                    "created_at": "2026-12-15T10:00:00Z",
                },
                "csrf_token": "example-csrf-token-value",
                "expires_at": "2026-12-15T11:00:00Z",
            }
        }
    )

    message: str
    user: UserResponse
    csrf_token: str
    expires_at: datetime | None = None
