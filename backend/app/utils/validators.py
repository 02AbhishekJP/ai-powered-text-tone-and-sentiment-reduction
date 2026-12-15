"""Domain validation helpers for authentication and 10-text submissions."""

from __future__ import annotations

import re
from dataclasses import dataclass

from app.utils.word_counter import (
    MAX_INPUT_WORDS,
    MAX_TOTAL_INPUT_WORDS,
    MIN_INPUT_WORDS,
    MIN_TOTAL_INPUT_WORDS,
    REQUIRED_TEXT_COUNT,
    count_words,
)

EMAIL_REGEX = re.compile(r"^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$")
SPECIAL_CHAR_REGEX = re.compile(r"[!@#$%^&*(),.?\":{}|<>_\-+=\[\]\\/;~`']")


def normalize_email(email: str) -> str:
    """Normalize email address by trimming whitespace and lowercasing."""
    return email.strip().lower()


def validate_email_format(email: str) -> str:
    """Validate email address format and return normalized email."""
    normalized = normalize_email(email)
    if not normalized or len(normalized) > 255 or not EMAIL_REGEX.match(normalized):
        raise ValueError("Please provide a valid email address.")
    return normalized


def validate_password_strength(password: str) -> str:
    """Validate password complexity requirements."""
    if len(password) < 8:
        raise ValueError("Password must be at least 8 characters long.")
    if len(password) > 128:
        raise ValueError("Password must not exceed 128 characters.")
    if not any(ch.isupper() for ch in password):
        raise ValueError("Password must contain at least one uppercase letter.")
    if not any(ch.islower() for ch in password):
        raise ValueError("Password must contain at least one lowercase letter.")
    if not any(ch.isdigit() for ch in password):
        raise ValueError("Password must contain at least one number.")
    if not SPECIAL_CHAR_REGEX.search(password):
        raise ValueError("Password must contain at least one special character.")
    return password


@dataclass(frozen=True)
class ValidatedTextItem:
    """Validated text entry with 1-based position and verified word count."""

    text_number: int
    content: str
    word_count: int


@dataclass(frozen=True)
class TextFieldError:
    """Detailed validation error for a specific input box."""

    text_number: int
    word_count: int
    message: str


def validate_submission_texts(
    texts: list[str],
) -> tuple[list[ValidatedTextItem], list[TextFieldError]]:
    """Validate that exactly 10 texts exist and each has 150-250 words.

    Returns ``(validated_items, field_errors)``.
    """
    if len(texts) != REQUIRED_TEXT_COUNT:
        raise ValueError(
            f"Exactly {REQUIRED_TEXT_COUNT} texts are required, but {len(texts)} were provided."
        )

    validated_items: list[ValidatedTextItem] = []
    field_errors: list[TextFieldError] = []

    for index, raw_text in enumerate(texts, start=1):
        cleaned = raw_text.strip() if isinstance(raw_text, str) else ""
        words = count_words(cleaned)

        if words == 0:
            field_errors.append(
                TextFieldError(
                    text_number=index,
                    word_count=0,
                    message=f"Text {index:02d} cannot be empty or whitespace only ({MIN_INPUT_WORDS} more words required).",
                )
            )
            continue

        if words < MIN_INPUT_WORDS:
            remaining = MIN_INPUT_WORDS - words
            field_errors.append(
                TextFieldError(
                    text_number=index,
                    word_count=words,
                    message=f"Text {index:02d} has {words} words; {remaining} more words required (minimum {MIN_INPUT_WORDS}).",
                )
            )
            continue

        if words > MAX_INPUT_WORDS:
            excess = words - MAX_INPUT_WORDS
            field_errors.append(
                TextFieldError(
                    text_number=index,
                    word_count=words,
                    message=f"Text {index:02d} exceeds the {MAX_INPUT_WORDS}-word limit by {excess} words ({words} words provided).",
                )
            )
            continue

        validated_items.append(
            ValidatedTextItem(
                text_number=index,
                content=cleaned,
                word_count=words,
            )
        )

    if not field_errors:
        total_words = sum(item.word_count for item in validated_items)
        if total_words < MIN_TOTAL_INPUT_WORDS or total_words > MAX_TOTAL_INPUT_WORDS:
            raise ValueError(
                f"Total combined word count ({total_words}) must be between "
                f"{MIN_TOTAL_INPUT_WORDS} and {MAX_TOTAL_INPUT_WORDS} words."
            )

    return validated_items, field_errors
