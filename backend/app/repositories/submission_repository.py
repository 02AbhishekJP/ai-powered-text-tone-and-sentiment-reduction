"""Database repository for atomic Submission and SubmissionText persistence."""

from __future__ import annotations

import uuid
from typing import Literal

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.models.submission import Submission, SubmissionText
from app.utils.validators import ValidatedTextItem
from app.utils.word_counter import REQUIRED_TEXT_COUNT


class SubmissionRepository:
    """Encapsulates submission persistence and user-scoped history queries."""

    def create_atomic(
        self,
        db: Session,
        user_id: uuid.UUID,
        analysis: str,
        analysis_word_count: int,
        validated_texts: list[ValidatedTextItem],
    ) -> Submission:
        """Create a submission and all 10 submission texts inside one atomic transaction."""
        if len(validated_texts) != REQUIRED_TEXT_COUNT:
            raise ValueError(
                f"Atomic submission creation requires exactly {REQUIRED_TEXT_COUNT} texts."
            )

        submission = Submission(
            user_id=user_id,
            analysis=analysis,
            analysis_word_count=analysis_word_count,
        )
        for item in validated_texts:
            submission.texts.append(
                SubmissionText(
                    text_number=item.text_number,
                    content=item.content,
                    word_count=item.word_count,
                )
            )

        try:
            db.add(submission)
            db.commit()
            db.refresh(submission)
            # Load texts eagerly before closing or returning
            _ = submission.texts
            return submission
        except Exception:
            db.rollback()
            raise

    def get_by_id(self, db: Session, submission_id: uuid.UUID) -> Submission | None:
        stmt = (
            select(Submission)
            .options(selectinload(Submission.texts))
            .where(Submission.id == submission_id)
        )
        return db.scalar(stmt)

    def list_for_user(
        self,
        db: Session,
        user_id: uuid.UUID,
        search: str | None = None,
        sort: Literal["newest", "oldest"] = "newest",
        page: int = 1,
        page_size: int = 10,
    ) -> tuple[list[Submission], int]:
        """Return paginated submissions belonging strictly to ``user_id``."""
        filters = [Submission.user_id == user_id]

        cleaned_search = (search or "").strip()
        if cleaned_search:
            escaped = (
                cleaned_search.replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_")
            )
            pattern = f"%{escaped}%"
            filters.append(Submission.analysis.ilike(pattern, escape="\\"))

        count_stmt = select(func.count(Submission.id)).where(*filters)
        total = int(db.scalar(count_stmt) or 0)

        order_clause = (
            Submission.created_at.desc()
            if sort == "newest"
            else Submission.created_at.asc()
        )
        offset = (page - 1) * page_size

        stmt = (
            select(Submission)
            .options(selectinload(Submission.texts))
            .where(*filters)
            .order_by(order_clause)
            .offset(offset)
            .limit(page_size)
        )
        items = list(db.scalars(stmt).all())
        return items, total


submission_repository = SubmissionRepository()
