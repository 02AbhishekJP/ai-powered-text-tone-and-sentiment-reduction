"""Submission and analysis API routes."""

from __future__ import annotations

import uuid
from typing import Literal

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.dependencies import enforce_ai_rate_limit, get_current_user
from app.database import get_db
from app.models.user import User
from app.schemas.common import ErrorResponse
from app.schemas.submission import (
    SubmissionCreateRequest,
    SubmissionDetailResponse,
    SubmissionListResponse,
)
from app.services.submission_service import submission_service

router = APIRouter(prefix="/submissions", tags=["Text Analysis & History"])


@router.post(
    "",
    response_model=SubmissionDetailResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit 10 texts and generate combined AI analysis",
    description=(
        "Validates exactly 10 text inputs (each 150-250 whitespace-separated words; "
        "1,500-2,500 combined words), generates one combined analysis <=100 words via "
        "Google Gemini, and atomically stores the submission and all 10 texts in PostgreSQL. "
        "Cookie-authenticated requests require the `X-CSRF-Token` header."
    ),
    responses={
        401: {"model": ErrorResponse, "description": "Authentication required"},
        403: {"model": ErrorResponse, "description": "Invalid CSRF token"},
        422: {"model": ErrorResponse, "description": "Validation failed for one or more text fields"},
        429: {"model": ErrorResponse, "description": "Rate limit exceeded"},
        502: {"model": ErrorResponse, "description": "Upstream AI provider error"},
        503: {"model": ErrorResponse, "description": "AI service unavailable or unconfigured"},
        504: {"model": ErrorResponse, "description": "AI analysis request timed out"},
    },
)
def create_submission(
    payload: SubmissionCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(enforce_ai_rate_limit),
) -> SubmissionDetailResponse:
    return submission_service.create_submission(
        db=db,
        current_user=current_user,
        raw_texts=payload.texts,
    )


@router.get(
    "",
    response_model=SubmissionListResponse,
    status_code=status.HTTP_200_OK,
    summary="List authenticated user's analysis history",
    description=(
        "Retrieves paginated previous submissions belonging strictly to the currently "
        "authenticated user, with optional keyword search and newest/oldest sorting."
    ),
    responses={
        401: {"model": ErrorResponse, "description": "Authentication required"},
    },
)
def list_submissions(
    search: str | None = Query(
        default=None,
        max_length=120,
        description="Optional case-insensitive search filter over generated analyses.",
    ),
    sort: Literal["newest", "oldest"] = Query(
        default="newest",
        description="Sort submissions chronologically ('newest' or 'oldest').",
    ),
    page: int = Query(default=1, ge=1, le=1000, description="Page number (1-indexed)."),
    page_size: int = Query(default=10, ge=1, le=50, description="Items per page."),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> SubmissionListResponse:
    return submission_service.list_submissions(
        db=db,
        current_user=current_user,
        search=search,
        sort=sort,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/{submission_id}",
    response_model=SubmissionDetailResponse,
    status_code=status.HTTP_200_OK,
    summary="Get a single submission and all 10 original texts",
    description=(
        "Retrieves the full combined AI analysis and all 10 original texts for a "
        "submission owned by the authenticated user."
    ),
    responses={
        401: {"model": ErrorResponse, "description": "Authentication required"},
        403: {"model": ErrorResponse, "description": "Submission belongs to another user"},
        404: {"model": ErrorResponse, "description": "Submission not found"},
    },
)
def get_submission(
    submission_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> SubmissionDetailResponse:
    return submission_service.get_submission(
        db=db,
        current_user=current_user,
        submission_id=submission_id,
    )
