import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Database,
  FileJson,
  History,
  Info,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { AnalysisLoadingOverlay } from "../components/AnalysisLoadingOverlay";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { TextInputCard } from "../components/TextInputCard";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useAnalysisForm } from "../hooks/useAnalysisForm";
import { AppShell } from "../layouts/AppShell";
import { extractApiError, submissionsApi } from "../services/api";
import {
  buildSampleCommentsJson,
  MAX_JSON_FILE_BYTES,
  parseCommentsJson,
} from "../utils/jsonImport";
import {
  MAX_TOTAL_INPUT_WORDS,
  MIN_TOTAL_INPUT_WORDS,
  REQUIRED_TEXT_COUNT,
} from "../utils/wordCounter";

export function DashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const {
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
  } = useAnalysisForm();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [savedCount, setSavedCount] = useState<number | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [serverFieldErrors, setServerFieldErrors] = useState<string[]>([]);

  const fetchSavedCount = useCallback(async () => {
    try {
      const response = await submissionsApi.list({ page: 1, pageSize: 1 });
      setSavedCount(response.total);
    } catch {
      setSavedCount((prev) => prev ?? 0);
    }
  }, []);

  useEffect(() => {
    void fetchSavedCount();
  }, [fetchSavedCount]);

  const handleLoadSample = () => {
    loadSampleData();
    setSubmissionError(null);
    setServerFieldErrors([]);
    showToast({
      title: "Sample dataset loaded",
      description: "Populated all 10 fields with realistic e-commerce customer feedback.",
      variant: "info",
    });
  };

  const handleJsonFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (file.size > MAX_JSON_FILE_BYTES) {
      showToast({
        title: "JSON file too large",
        description: "Please upload a JSON file smaller than 256 KB.",
        variant: "error",
      });
      return;
    }

    try {
      const rawText = await file.text();
      const result = parseCommentsJson(rawText);
      setAllTexts(result.texts);
      setSubmissionError(null);
      setServerFieldErrors([]);

      if (result.notice) {
        showToast({
          title: `Imported from ${file.name}`,
          description: result.notice,
          variant: "warning",
        });
      } else {
        showToast({
          title: `Loaded ${result.importedCount} texts from ${file.name}`,
          description: "Review each field's word count indicator before generating analysis.",
          variant: "success",
        });
      }
    } catch (err) {
      showToast({
        title: "Could not import JSON file",
        description: err instanceof Error ? err.message : "Invalid JSON comment file.",
        variant: "error",
      });
    }
  };

  const handleDownloadJsonTemplate = () => {
    const jsonContent = buildSampleCommentsJson();
    const blob = new Blob([jsonContent], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "textanalyzer-comments-template.json";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast({
      title: "JSON template downloaded",
      description: "Edit the 10 comments and upload it back using Import JSON.",
      variant: "info",
    });
  };

  const handleConfirmClear = () => {
    clearAll();
    setConfirmClearOpen(false);
    setSubmissionError(null);
    setServerFieldErrors([]);
    showToast({
      title: "Inputs cleared",
      description: "All 10 text fields have been reset.",
      variant: "info",
    });
  };

  const handleGenerate = async () => {
    if (!canSubmit || isGenerating) return;
    setIsGenerating(true);
    setSubmissionError(null);
    setServerFieldErrors([]);

    try {
      const created = await submissionsApi.create(texts);
      clearAll();
      showToast({
        title: "Analysis generated",
        description: `Combined ${created.analysis_word_count}-word analysis saved to your history.`,
        variant: "success",
      });
      navigate(`/results/${created.id}`, { state: { submission: created } });
    } catch (err) {
      const apiErr = extractApiError(err);
      setSubmissionError(apiErr.message);
      if (apiErr.fieldErrors.length > 0) {
        setServerFieldErrors(apiErr.fieldErrors.map((item) => item.message));
      }
      showToast({
        title: "Analysis failed",
        description: "Your entered texts are preserved so you can retry.",
        variant: "error",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <AppShell
      title="New Text Analysis"
      subtitle="Submit 10 validated texts (150–250 words each) to generate one ≤100-word combined analysis."
    >
      {isGenerating && <AnalysisLoadingOverlay />}

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear all entered texts?"
        description="This will remove all content across Text 01 through Text 10. Unsaved draft entries cannot be recovered."
        confirmLabel="Clear All Texts"
        cancelLabel="Keep Editing"
        onConfirm={handleConfirmClear}
        onCancel={() => setConfirmClearOpen(false)}
      />

      <div className="space-y-6">
        {/* Welcome & Instructions Banner */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Welcome back{user?.email ? `, ${user.email.split("@")[0]}` : ""}
              </h2>
              <p className="mt-1 max-w-3xl text-sm leading-relaxed text-slate-600">
                Enter exactly <strong>10 texts</strong> below—each between{" "}
                <strong>150 and 250 words</strong> (recommended ~200 words,{" "}
                {MIN_TOTAL_INPUT_WORDS.toLocaleString()}–{MAX_TOTAL_INPUT_WORDS.toLocaleString()}{" "}
                combined words). TextAnalyzer AI synthesizes recurring themes, overall tone, and
                key takeaways into a single response capped strictly at{" "}
                <strong>100 words</strong>.
              </p>
            </div>

            <div className="flex shrink-0 items-start gap-2 rounded-xl border border-indigo-100 bg-indigo-50/70 px-3.5 py-2.5 text-xs text-indigo-800 lg:max-w-xs">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
              <span>
                Submitted content is sent securely from our backend to Google Gemini AI for
                analysis.
              </span>
            </div>
          </div>

          {/* Overview Statistics */}
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
              <p className="text-xs font-medium text-slate-500">Completed Inputs</p>
              <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
                {completedCount}{" "}
                <span className="text-sm font-medium text-slate-400">
                  / {REQUIRED_TEXT_COUNT}
                </span>
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
              <p className="text-xs font-medium text-slate-500">Total Input Words</p>
              <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
                {totalWords.toLocaleString()}{" "}
                <span className="text-xs font-normal text-slate-400">/ 2,500 max</span>
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
              <p className="text-xs font-medium text-slate-500">Saved Analyses</p>
              <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
                {savedCount === null ? "—" : savedCount}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
              <p className="text-xs font-medium text-slate-500">Submission Progress</p>
              <p className="mt-1 text-xl font-bold text-indigo-600 tabular-nums">
                {progressPercentage}%
              </p>
            </div>
          </div>

          {/* Interactive Progress Bar */}
          <div className="mt-4">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600">
                Validation readiness ({completedCount} of {REQUIRED_TEXT_COUNT} fields valid)
              </span>
              <span className="font-medium text-slate-500 tabular-nums">
                {canSubmit
                  ? "Ready to analyze"
                  : `${REQUIRED_TEXT_COUNT - completedCount} remaining`}
              </span>
            </div>
            <div
              className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
              role="progressbar"
              aria-valuenow={progressPercentage}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Text submission completion percentage"
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  canSubmit ? "bg-emerald-500" : "bg-indigo-600"
                }`}
                style={{ width: `${progressPercentage}%` }}
              />
            </div>
          </div>

          {/* Dashboard Action Controls */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleJsonFileChange}
                aria-label="Import JSON comment file"
                className="hidden"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isGenerating}
                className="inline-flex items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50/70 px-3.5 py-2 text-sm font-medium text-indigo-700 transition-colors hover:bg-indigo-100/70 disabled:opacity-60"
              >
                <Upload className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                Import JSON
              </button>

              <button
                type="button"
                onClick={handleDownloadJsonTemplate}
                disabled={isGenerating}
                title="Download sample 10-comment JSON template"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
              >
                <FileJson className="h-4 w-4 text-slate-500" aria-hidden="true" />
                JSON Template
              </button>

              <button
                type="button"
                onClick={handleLoadSample}
                disabled={isGenerating}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
              >
                <Database className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                Load Sample Data
              </button>

              <button
                type="button"
                onClick={() => setConfirmClearOpen(true)}
                disabled={!hasAnyContent || isGenerating}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4 text-slate-500" aria-hidden="true" />
                Clear All
              </button>

              <button
                type="button"
                onClick={() => navigate("/history")}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                <History className="h-4 w-4 text-slate-500" aria-hidden="true" />
                View History
              </button>
            </div>

            <button
              type="button"
              onClick={handleGenerate}
              disabled={!canSubmit || isGenerating}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Generate AI Analysis
            </button>
          </div>
        </section>

        {/* Error Alert (preserves all entered text) */}
        {submissionError && (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 sm:flex-row sm:items-start sm:justify-between"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />
              <div>
                <p className="font-semibold">Unable to complete AI analysis</p>
                <p className="mt-0.5 text-rose-800">{submissionError}</p>
                {serverFieldErrors.length > 0 && (
                  <ul className="mt-2 list-disc space-y-0.5 pl-4 text-xs text-rose-700">
                    {serverFieldErrors.map((msg, idx) => (
                      <li key={idx}>{msg}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            {canSubmit && (
              <button
                type="button"
                onClick={handleGenerate}
                disabled={isGenerating}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry Analysis
              </button>
            )}
          </div>
        )}

        {/* 10 Text Input Cards Grid (2 columns desktop, 1 column mobile) */}
        <section aria-label="Ten text input fields">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {texts.map((value, index) => (
              <TextInputCard
                key={index}
                index={index}
                value={value}
                validation={validations[index]}
                disabled={isGenerating}
                onChange={updateText}
              />
            ))}
          </div>
        </section>

        {/* Bottom Generate Action Bar for convenience after scrolling */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-card">
          <div className="text-sm text-slate-600">
            <span className="font-semibold text-slate-900">{completedCount}/10</span> valid texts ·{" "}
            <span className="font-semibold text-slate-900">
              {totalWords.toLocaleString()}
            </span>{" "}
            total words
          </div>
          <button
            type="button"
            onClick={handleGenerate}
            disabled={!canSubmit || isGenerating}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Generate AI Analysis
          </button>
        </div>
      </div>
    </AppShell>
  );
}
