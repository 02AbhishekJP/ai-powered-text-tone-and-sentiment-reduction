import { useMemo } from "react";
import { useDraftTexts } from "../context/DraftContext";
import { REQUIRED_TEXT_COUNT, validateTextBox } from "../utils/wordCounter";

export function useAnalysisForm() {
  const { texts, updateText, setAllTexts, clearAll, loadSampleData } = useDraftTexts();

  const validations = useMemo(() => texts.map((text) => validateTextBox(text)), [texts]);

  const completedCount = useMemo(
    () => validations.filter((item) => item.isValid).length,
    [validations]
  );

  const totalWords = useMemo(
    () => validations.reduce((sum, item) => sum + item.wordCount, 0),
    [validations]
  );

  const hasAnyContent = useMemo(
    () => texts.some((text) => text.trim().length > 0),
    [texts]
  );

  const progressPercentage = Math.round((completedCount / REQUIRED_TEXT_COUNT) * 100);
  const canSubmit = completedCount === REQUIRED_TEXT_COUNT;

  return {
    texts,
    validations,
    completedCount,
    totalWords,
    hasAnyContent,
    progressPercentage,
    canSubmit,
    updateText,
    setAllTexts,
    clearAll,
    loadSampleData,
  };
}
