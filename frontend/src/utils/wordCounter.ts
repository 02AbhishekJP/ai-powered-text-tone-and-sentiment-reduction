import { WordValidationState } from "../types";

export const MIN_INPUT_WORDS = 150;
export const MAX_INPUT_WORDS = 250;
export const RECOMMENDED_INPUT_WORDS = 200;
export const REQUIRED_TEXT_COUNT = 10;
export const MIN_TOTAL_INPUT_WORDS = MIN_INPUT_WORDS * REQUIRED_TEXT_COUNT;
export const MAX_TOTAL_INPUT_WORDS = MAX_INPUT_WORDS * REQUIRED_TEXT_COUNT;
export const MAX_ANALYSIS_WORDS = 100;

/**
 * Count non-empty whitespace-separated tokens, matching backend Python `len(text.split())`.
 */
export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) {
    return 0;
  }
  return trimmed.split(/\s+/).length;
}

/**
 * Evaluate a single text box against the strict 150-250 word window.
 */
export function validateTextBox(text: string): WordValidationState {
  const wordCount = countWords(text);

  if (wordCount === 0) {
    return {
      wordCount: 0,
      status: "empty",
      message: `0 / ${MAX_INPUT_WORDS} words`,
      isValid: false,
    };
  }

  if (wordCount < MIN_INPUT_WORDS) {
    const remaining = MIN_INPUT_WORDS - wordCount;
    return {
      wordCount,
      status: "below_min",
      message: `${remaining} more ${remaining === 1 ? "word" : "words"} required`,
      isValid: false,
    };
  }

  if (wordCount > MAX_INPUT_WORDS) {
    const excess = wordCount - MAX_INPUT_WORDS;
    return {
      wordCount,
      status: "exceeded",
      message: `Word limit exceeded by ${excess} ${excess === 1 ? "word" : "words"}`,
      isValid: false,
    };
  }

  return {
    wordCount,
    status: "valid",
    message: `Valid input — ${wordCount} words`,
    isValid: true,
  };
}
