"""Shared Pydantic schemas for errors, status messages, and health checks."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class ErrorField(BaseModel):
    """Per-field validation error item."""

    field: str = Field(..., examples=["text_01"])
    message: str = Field(..., examples=["Text 01 has 120 words; 30 more words required."])
    word_count: int | None = Field(default=None, examples=[120])


class ErrorResponse(BaseModel):
    """Consistent error payload returned across all API endpoints."""

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "detail": "Input validation failed.",
                "error_code": "VALIDATION_ERROR",
                "errors": [
                    {
                        "field": "text_01",
                        "message": "Text 01 has 149 words; 1 more words required (minimum 150).",
                        "word_count": 149,
                    }
                ],
            }
        }
    )

    detail: str
    error_code: str = "ERROR"
    errors: list[ErrorField] | None = None
    metadata: dict[str, Any] | None = None


class MessageResponse(BaseModel):
    """Simple confirmation message response."""

    message: str = Field(..., examples=["Operation completed successfully."])


class HealthResponse(BaseModel):
    """Backend service availability response."""

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "status": "ok",
                "service": "TextAnalyzer AI",
                "version": "1.0.0",
                "environment": "production",
                "database": "connected",
                "ai_configured": True,
                "timestamp": "2026-12-15T10:00:00Z",
            }
        }
    )

    status: str
    service: str
    version: str
    environment: str
    database: str
    ai_configured: bool
    timestamp: datetime
