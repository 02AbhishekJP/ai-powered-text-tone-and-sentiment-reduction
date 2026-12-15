"""Business logic service for submission validation, AI analysis, and history retrieval."""

from __future__ import annotations

import logging
import math
import uuid
from typing import Literal

from fastapi import HTTPException, status
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.models.submission import Submission
from app.models.user import User
from app.repositories.submission_repository import submission_repository
from app.schemas.submission import (
    SubmissionDetailResponse,
    SubmissionListResponse,
    SubmissionSummaryResponse,
    SubmissionTextResponse,
)
from app.services.ai_service import ai_service
from app.utils.validators import validate_submission_texts
from app.utils.word_counter import MAX_ANALYSIS_WORDS, REQUIRED_TEXT_COUNT

logger = logging.getLogger("textanalyzer.submission")


class SubmissionValidationError(HTTPException):
    """Structured 422 validation error carrying per-field text error metadata."""

    def __init__(self, detail: str, errors: list[dict[str, object]] | None = None) -> None:
        super().__init__(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=detail,
        )
        self.errors = errors or []


def _build_preview(analysis: str, max_chars: int = 160) -> str:
    collapsed = " ".join(analysis.split())
    if len(collapsed) <= max_chars:
        return collapsed
    return collapsed[: max_chars - 3].rstrip() + "..."


def _to_detail_response(submission: Submission) -> SubmissionDetailResponse:
    texts = sorted(submission.texts, key=lambda item: item.text_number)
    return SubmissionDetailResponse(
        id=submission.id,
        user_id=submission.user_id,
        analysis=submission.analysis,
        analysis_word_count=submission.analysis_word_count,
        total_input_words=sum(t.word_count for t in texts),
        text_count=len(texts),
        created_at=submission.created_at,
        texts=[SubmissionTextResponse.model_validate(t) for t in texts],
    )


def _to_summary_response(submission: Submission) -> SubmissionSummaryResponse:
    texts = submission.texts
    return SubmissionSummaryResponse(
        id=submission.id,
        analysis=submission.analysis,
        analysis_preview=_build_preview(submission.analysis),
        analysis_word_count=submission.analysis_word_count,
        total_input_words=sum(t.word_count for t in texts),
        text_count=len(texts),
        created_at=submission.created_at,
    )


class SubmissionService:
    """Coordinates submission validation, AI analysis, and user-isolated retrieval."""

    def create_submission(
        self,
        db: Session,
        current_user: User,
        raw_texts: list[str],
    ) -> SubmissionDetailResponse:
        try:
            validated_items, field_errors = validate_submission_texts(raw_texts)
        except ValueError as exc:
            raise SubmissionValidationError(detail=str(exc)) from exc

        if field_errors:
            formatted_errors = [
                {
                    "field": f"text_{err.text_number:02d}",
                    "message": err.message,
                    "word_count": err.word_count,
                }
                for err in field_errors
            ]
            raise SubmissionValidationError(
                detail=f"{len(field_errors)} of {REQUIRED_TEXT_COUNT} text fields failed validation.",
                errors=formatted_errors,
            )

        generated = ai_service.generate_combined_analysis(
            user_id=current_user.id,
            texts=validated_items,
        )
        if generated.word_count < 1 or generated.word_count > MAX_ANALYSIS_WORDS:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Generated analysis did not satisfy the maximum 100-word limit.",
            )

        try:
            submission = submission_repository.create_atomic(
                db=db,
                user_id=current_user.id,
                analysis=generated.analysis,
                analysis_word_count=generated.word_count,
                validated_texts=validated_items,
            )
        except SQLAlchemyError as exc:
            logger.exception("Database failure while persisting submission for user %s", current_user.id)
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to save submission to the database. No partial records were stored.",
            ) from exc

        return _to_detail_response(submission)

    def list_submissions(
        self,
        db: Session,
        current_user: User,
        search: str | None = None,
        sort: Literal["newest", "oldest"] = "newest",
        page: int = 1,
        page_size: int = 10,
    ) -> SubmissionListResponse:
        items, total = submission_repository.list_for_user(
            db=db,
            user_id=current_user.id,
            search=search,
            sort=sort,
            page=page,
            page_size=page_size,
        )
        total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1
        return SubmissionListResponse(
            items=[_to_summary_response(item) for item in items],
            total=total,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
            sort=sort,
            search=search.strip() if search and search.strip() else None,
        )

    def get_submission(
        self,
        db: Session,
        current_user: User,
        submission_id: uuid.UUID,
    ) -> SubmissionDetailResponse:
        submission = submission_repository.get_by_id(db=db, submission_id=submission_id)
        if submission is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Submission not found.",
            )
        if submission.user_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to access this submission.",
            )
        return _to_detail_response(submission)


submission_service = SubmissionService()
