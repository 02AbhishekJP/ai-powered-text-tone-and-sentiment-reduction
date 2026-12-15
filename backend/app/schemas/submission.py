"""Submission and AI analysis Pydantic request and response schemas."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class SubmissionCreateRequest(BaseModel):
    """Payload containing exactly 10 texts (150-250 words each) for combined AI analysis."""

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "texts": [
                    "Sample text 01 containing between 150 and 250 whitespace-separated words...",
                    "Sample text 02 containing between 150 and 250 whitespace-separated words...",
                    "Sample text 03 containing between 150 and 250 whitespace-separated words...",
                    "Sample text 04 containing between 150 and 250 whitespace-separated words...",
                    "Sample text 05 containing between 150 and 250 whitespace-separated words...",
                    "Sample text 06 containing between 150 and 250 whitespace-separated words...",
                    "Sample text 07 containing between 150 and 250 whitespace-separated words...",
                    "Sample text 08 containing between 150 and 250 whitespace-separated words...",
                    "Sample text 09 containing between 150 and 250 whitespace-separated words...",
                    "Sample text 10 containing between 150 and 250 whitespace-separated words...",
                ]
            }
        }
    )

    texts: list[str] = Field(
        ...,
        description="Array of exactly 10 text inputs, each containing 150 to 250 words.",
    )


class SubmissionTextResponse(BaseModel):
    """Individual stored text record within a submission."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    text_number: int = Field(..., ge=1, le=10)
    content: str
    word_count: int = Field(..., ge=150, le=250)


class SubmissionSummaryResponse(BaseModel):
    """Compact submission summary returned in paginated submission history."""

    model_config = ConfigDict(
        from_attributes=True,
        json_schema_extra={
            "example": {
                "id": "b7b7d4be-44d4-4399-9a06-44797d2f2b11",
                "analysis": "Themes: Delivery delays and packaging damage contrasted with durable product quality. Tone: Constructively critical yet appreciative of core utility. Takeaways: Prioritize shipping carrier reliability, reinforce protective packaging, and streamline refund turnarounds to boost retention.",
                "analysis_preview": "Themes: Delivery delays and packaging damage contrasted with durable product quality...",
                "analysis_word_count": 37,
                "total_input_words": 1984,
                "text_count": 10,
                "created_at": "2026-12-15T10:15:00Z",
            }
        },
    )

    id: uuid.UUID
    analysis: str
    analysis_preview: str
    analysis_word_count: int = Field(..., ge=1, le=100)
    total_input_words: int = Field(..., ge=1500, le=2500)
    text_count: int = Field(default=10)
    created_at: datetime


class SubmissionDetailResponse(BaseModel):
    """Complete stored submission including the combined analysis and all 10 texts."""

    model_config = ConfigDict(
        from_attributes=True,
        json_schema_extra={
            "example": {
                "id": "b7b7d4be-44d4-4399-9a06-44797d2f2b11",
                "user_id": "550e8400-e29b-41d4-a716-446655440000",
                "analysis": "Themes: Delivery delays and packaging damage contrasted with durable product quality. Tone: Constructively critical yet appreciative of core utility. Takeaways: Prioritize shipping carrier reliability, reinforce protective packaging, and streamline refund turnarounds to boost retention.",
                "analysis_word_count": 37,
                "total_input_words": 1984,
                "text_count": 10,
                "created_at": "2026-12-15T10:15:00Z",
                "texts": [],
            }
        },
    )

    id: uuid.UUID
    user_id: uuid.UUID
    analysis: str
    analysis_word_count: int = Field(..., ge=1, le=100)
    total_input_words: int = Field(..., ge=1500, le=2500)
    text_count: int = Field(default=10)
    created_at: datetime
    texts: list[SubmissionTextResponse]


class SubmissionListResponse(BaseModel):
    """Paginated submission history response for the authenticated user."""

    items: list[SubmissionSummaryResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
    sort: Literal["newest", "oldest"] = "newest"
    search: str | None = None
