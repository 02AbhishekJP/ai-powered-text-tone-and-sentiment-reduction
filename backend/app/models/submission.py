"""Submission and SubmissionText ORM models."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.user import utc_now

if TYPE_CHECKING:
    from app.models.user import User


class Submission(Base):
    """A single analysis submission consisting of 10 input texts and 1 combined AI analysis."""

    __tablename__ = "submissions"
    __table_args__ = (
        CheckConstraint(
            "analysis_word_count >= 1 AND analysis_word_count <= 100",
            name="ck_submissions_analysis_word_count_range",
        ),
        Index("ix_submissions_user_id_created_at", "user_id", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        nullable=False,
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    analysis: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )
    analysis_word_count: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        index=True,
        nullable=False,
    )

    user: Mapped["User"] = relationship("User", back_populates="submissions")
    texts: Mapped[list["SubmissionText"]] = relationship(
        "SubmissionText",
        back_populates="submission",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="SubmissionText.text_number",
    )

    @property
    def total_input_words(self) -> int:
        return sum(text.word_count for text in self.texts)

    def __repr__(self) -> str:
        return f"<Submission id={self.id} user_id={self.user_id} words={self.analysis_word_count}>"


class SubmissionText(Base):
    """Individual input text belonging to a submission (numbered 1..10)."""

    __tablename__ = "submission_texts"
    __table_args__ = (
        CheckConstraint(
            "text_number >= 1 AND text_number <= 10",
            name="ck_submission_texts_number_range",
        ),
        CheckConstraint(
            "word_count >= 150 AND word_count <= 250",
            name="ck_submission_texts_word_count_range",
        ),
        UniqueConstraint(
            "submission_id",
            "text_number",
            name="uq_submission_texts_submission_id_text_number",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        nullable=False,
    )
    submission_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("submissions.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    text_number: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )
    content: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )
    word_count: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    submission: Mapped["Submission"] = relationship("Submission", back_populates="texts")

    def __repr__(self) -> str:
        return (
            f"<SubmissionText id={self.id} submission_id={self.submission_id} "
            f"text_number={self.text_number} word_count={self.word_count}>"
        )
