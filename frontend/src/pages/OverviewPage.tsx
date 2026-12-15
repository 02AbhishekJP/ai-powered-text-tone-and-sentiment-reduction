import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FilePlus2,
  History,
  Layers,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { HistorySkeleton } from "../components/SkeletonLoader";
import { useAuth } from "../context/AuthContext";
import { useAnalysisForm } from "../hooks/useAnalysisForm";
import { AppShell } from "../layouts/AppShell";
import { extractApiError, submissionsApi } from "../services/api";
import { SubmissionSummary } from "../types";

export function OverviewPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { completedCount, totalWords } = useAnalysisForm();

  const [recentItems, setRecentItems] = useState<SubmissionSummary[]>([]);
  const [totalSaved, setTotalSaved] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const data = await submissionsApi.list({ page: 1, pageSize: 4, sort: "newest" });
      setRecentItems(data.items);
      setTotalSaved(data.total);
    } catch (err) {
      setErrorMessage(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  return (
    <AppShell
      title="Workspace Overview"
      subtitle="Monitor saved analyses, draft readiness, and recent AI synthesis reports."
    >
      <div className="space-y-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Active Workspace
              </span>
              <h2 className="mt-2.5 text-xl font-bold text-slate-900">
                Hello, {user?.email}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Analyze customer reviews, employee surveys, bug reports, or research notes in
                batches of 10 structured inputs.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => navigate("/dashboard")}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
              >
                <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                New Analysis
              </button>
              <button
                type="button"
                onClick={() => navigate("/history")}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <History className="h-4 w-4" aria-hidden="true" />
                Full History
              </button>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Saved Analyses</span>
                <Layers className="h-4 w-4 text-indigo-600" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {loading ? "—" : totalSaved}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {loading ? "Loading..." : `${totalSaved * 10} total source texts analyzed`}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Current Draft Readiness</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {completedCount} / 10
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {totalWords.toLocaleString()} words entered in active workspace
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Security & Isolation</span>
                <ShieldCheck className="h-4 w-4 text-indigo-600" aria-hidden="true" />
              </div>
              <p className="mt-2 text-sm font-semibold text-slate-900">
                HttpOnly JWT + CSRF Protected
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Strict ≤100-word output enforcement on server
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">Recent Analyses</h3>
            <Link
              to="/history"
              className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-700"
            >
              View all
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {loading ? (
            <HistorySkeleton />
          ) : errorMessage ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={loadOverview}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry
              </button>
            </div>
          ) : recentItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-8 text-center">
              <p className="text-sm font-medium text-slate-700">No analyses generated yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Head to New Analysis and load the built-in e-commerce feedback sample or enter
                your own 10 texts.
              </p>
              <button
                type="button"
                onClick={() => navigate("/dashboard")}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Start First Analysis
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {recentItems.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>{new Date(item.created_at).toLocaleString()}</span>
                      <span>·</span>
                      <span>{item.analysis_word_count} output words</span>
                      <span>·</span>
                      <span>{item.total_input_words.toLocaleString()} input words</span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-sm text-slate-700">
                      {item.analysis_preview}
                    </p>
                  </div>
                  <Link
                    to={`/results/${item.id}`}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    View Details
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
