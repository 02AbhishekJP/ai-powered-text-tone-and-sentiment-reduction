import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FilePlus2,
  FileText,
  History,
  Layers,
  Lightbulb,
  MessageSquareHeart,
  RefreshCw,
} from "lucide-react";
import { AccordionTextList } from "../components/AccordionTextList";
import { ResultSkeleton } from "../components/SkeletonLoader";
import { useToast } from "../context/ToastContext";
import { useDraftTexts } from "../context/DraftContext";
import { AppShell } from "../layouts/AppShell";
import { extractApiError, submissionsApi } from "../services/api";
import { SubmissionDetail } from "../types";
import { parseAnalysisSections } from "../utils/analysisParser";

export function AnalysisResultPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { clearAll } = useDraftTexts();

  const initialFromState = (location.state as { submission?: SubmissionDetail } | null)
    ?.submission;

  const [submission, setSubmission] = useState<SubmissionDetail | null>(
    initialFromState && initialFromState.id === id ? initialFromState : null
  );
  const [loading, setLoading] = useState(!submission);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const originalTextsRef = useRef<HTMLDivElement>(null);

  const fetchSubmission = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setErrorMessage(null);
    try {
      const detail = await submissionsApi.getById(id);
      setSubmission(detail);
    } catch (err) {
      setErrorMessage(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!submission || submission.id !== id) {
      void fetchSubmission();
    }
  }, [id, submission, fetchSubmission]);

  const parsedSections = useMemo(
    () => (submission ? parseAnalysisSections(submission.analysis) : null),
    [submission]
  );

  const handleCopyAnalysis = async () => {
    if (!submission) return;
    try {
      await navigator.clipboard.writeText(submission.analysis);
      setCopied(true);
      showToast({
        title: "Copied to clipboard",
        description: "The combined AI analysis is ready to paste.",
        variant: "success",
      });
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      showToast({
        title: "Copy failed",
        description: "Please copy the analysis text manually.",
        variant: "error",
      });
    }
  };

  const handleDownloadTxt = () => {
    if (!submission) return;
    const formattedDate = new Date(submission.created_at).toISOString();
    const lines = [
      "TEXTANALYZER AI — COMBINED ANALYSIS REPORT",
      "==========================================",
      `Submission ID: ${submission.id}`,
      `Created At: ${formattedDate}`,
      `Texts Analyzed: ${submission.text_count}`,
      `Total Input Words: ${submission.total_input_words}`,
      `Combined Analysis Word Count: ${submission.analysis_word_count} / 100`,
      "",
      "COMBINED AI ANALYSIS",
      "--------------------",
      submission.analysis,
      "",
      "ORIGINAL SUBMITTED TEXTS",
      "------------------------",
      ...submission.texts.flatMap((t) => [
        `\n[Text ${String(t.text_number).padStart(2, "0")} — ${t.word_count} words]`,
        t.content,
      ]),
    ];

    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `textanalyzer-report-${submission.id.slice(0, 8)}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast({
      title: "Report downloaded",
      description: "Saved full analysis and source texts as a .txt file.",
      variant: "success",
    });
  };

  const handleStartNewAnalysis = () => {
    clearAll();
    navigate("/dashboard");
  };

  const scrollToOriginalTexts = () => {
    originalTextsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <AppShell
      title="Analysis Result"
      subtitle="Combined ≤100-word synthesis and archived source texts."
    >
      {loading ? (
        <ResultSkeleton />
      ) : errorMessage || !submission ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-card"
        >
          <AlertCircle className="mx-auto h-10 w-10 text-rose-500" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">
            Could not load submission
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {errorMessage || "The requested analysis submission was not found."}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={fetchSubmission}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry
            </button>
            <button
              type="button"
              onClick={() => navigate("/history")}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Back to History
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Status & Summary Metadata */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Analysis Completed
              </div>

              <span className="text-xs font-medium text-slate-500">
                {new Date(submission.created_at).toLocaleString()}
              </span>
            </div>

            <div className="mt-5 rounded-xl border border-indigo-100 bg-indigo-50/40 p-5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-indigo-900">
                  Combined AI-Generated Analysis
                </h2>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-indigo-700 border border-indigo-200 tabular-nums">
                  {submission.analysis_word_count} / 100 words
                </span>
              </div>
              <p className="whitespace-pre-line text-base leading-relaxed text-slate-800">
                {submission.analysis}
              </p>
            </div>

            {/* Extracted Themes, Tone, and Takeaways (from the same <=100-word analysis) */}
            {parsedSections?.isStructured && (
              <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-700">
                    <Layers className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                    Common Themes
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-700">
                    {parsedSections.themes || "Included in the combined analysis above."}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-700">
                    <MessageSquareHeart
                      className="h-4 w-4 text-indigo-600"
                      aria-hidden="true"
                    />
                    Overall Tone
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-700">
                    {parsedSections.tone || "Included in the combined analysis above."}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-700">
                    <Lightbulb className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                    Key Takeaways
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-700">
                    {parsedSections.takeaways || "Included in the combined analysis above."}
                  </p>
                </div>
              </div>
            )}

            {/* Metrics Bar */}
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                <p className="text-xs font-medium text-slate-500">Analysis Word Count</p>
                <p className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                  {submission.analysis_word_count}{" "}
                  <span className="text-xs font-normal text-slate-400">/ 100 max</span>
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                <p className="text-xs font-medium text-slate-500">Total Input Words</p>
                <p className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                  {submission.total_input_words.toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                <p className="text-xs font-medium text-slate-500">Texts Analyzed</p>
                <p className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                  {submission.text_count}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                <p className="text-xs font-medium text-slate-500">Completed At</p>
                <p className="mt-1 truncate text-sm font-semibold text-slate-900">
                  {new Date(submission.created_at).toLocaleDateString()} ·{" "}
                  {new Date(submission.created_at).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-5">
              <button
                type="button"
                onClick={handleCopyAnalysis}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700"
              >
                {copied ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
                {copied ? "Copied!" : "Copy Analysis"}
              </button>

              <button
                type="button"
                onClick={handleDownloadTxt}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-4 w-4 text-slate-500" aria-hidden="true" />
                Download Analysis as TXT
              </button>

              <button
                type="button"
                onClick={handleStartNewAnalysis}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <FilePlus2 className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                Start New Analysis
              </button>

              <button
                type="button"
                onClick={() => navigate("/history")}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <History className="h-4 w-4 text-slate-500" aria-hidden="true" />
                View Submission History
              </button>

              <button
                type="button"
                onClick={scrollToOriginalTexts}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                <FileText className="h-4 w-4 text-slate-500" aria-hidden="true" />
                View Original Texts
              </button>
            </div>
          </section>

          {/* Original Submitted Texts Accordion */}
          <div ref={originalTextsRef}>
            <AccordionTextList texts={submission.texts} />
          </div>
        </div>
      )}
    </AppShell>
  );
}
