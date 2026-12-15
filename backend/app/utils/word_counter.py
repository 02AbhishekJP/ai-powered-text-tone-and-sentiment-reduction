"""Consistent whitespace-token word counting and output length enforcement utilities."""

from __future__ import annotations

import re

MIN_INPUT_WORDS = 150
MAX_INPUT_WORDS = 250
REQUIRED_TEXT_COUNT = 10
MIN_TOTAL_INPUT_WORDS = MIN_INPUT_WORDS * REQUIRED_TEXT_COUNT  # 1,500
MAX_TOTAL_INPUT_WORDS = MAX_INPUT_WORDS * REQUIRED_TEXT_COUNT  # 2,500
MAX_ANALYSIS_WORDS = 100

_TOKEN_PATTERN = re.compile(r"\S+")


def count_words(text: str | None) -> int:
    """Count words as non-empty whitespace-separated tokens."""
    if not text:
        return 0
    return len(text.split())


def truncate_to_word_limit(text: str, max_words: int = MAX_ANALYSIS_WORDS) -> str:
    """Safely truncate text to at most ``max_words`` whitespace-separated tokens.

    Preserves existing line breaks and structure up to the boundary, removes
    trailing dangling punctuation/list markers, and ensures the final string
    never exceeds ``max_words`` tokens.
    """
    if max_words <= 0:
        return ""

    stripped = text.strip()
    if not stripped:
        return ""

    if count_words(stripped) <= max_words:
        return stripped

    matches = list(_TOKEN_PATTERN.finditer(stripped))
    cutoff_index = matches[max_words - 1].end()
    truncated = stripped[:cutoff_index].rstrip()

    # Remove dangling trailing bullet or punctuation-only tokens (e.g., "-", "*")
    tokens = truncated.split()
    while tokens and re.fullmatch(r"[-*•:;,()\[\]]+", tokens[-1]):
        tokens.pop()
        if not tokens:
            break
        last_pos = truncated.rfind(tokens[-1])
        truncated = truncated[: last_pos + len(tokens[-1])].rstrip()

    if not truncated:
        return ""

    # Clean trailing unfinished connector punctuation and ensure clean sentence ending
    truncated = re.sub(r"[,;:\-(/\[\\]+$", "", truncated).rstrip()
    if truncated and truncated[-1] not in ".!?":
        truncated = f"{truncated}."

    # Final defensive check: guarantee exact token bound
    final_words = truncated.split()
    if len(final_words) > max_words:
        truncated = " ".join(final_words[:max_words])

    return truncated
