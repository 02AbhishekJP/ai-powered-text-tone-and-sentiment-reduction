import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FilePlus2,
  Inbox,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { HistorySkeleton } from "../components/SkeletonLoader";
import { AppShell } from "../layouts/AppShell";
import { extractApiError, submissionsApi } from "../services/api";
import { SubmissionSummary } from "../types";

export function HistoryPage() {
  const navigate = useNavigate();

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<SubmissionSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const response = await submissionsApi.list({
        search: debouncedSearch || undefined,
        sort,
        page,
        pageSize: 8,
      });
      setItems(response.items);
      setTotal(response.total);
      setTotalPages(response.total_pages);
    } catch (err) {
      setErrorMessage(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, sort, page]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const toggleExpand = (submissionId: string) => {
    setExpandedIds((prev) => ({ ...prev, [submissionId]: !prev[submissionId] }));
  };

  return (
    <AppShell
      title="Analysis History"
      subtitle="Search, sort, and inspect your previous combined text analyses."
    >
      <div className="space-y-6">
        {/* Filter & Sort Controls */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search analyses by theme, keyword, or takeaway..."
                aria-label="Search previous analyses"
                className="w-full rounded-lg border border-slate-200 bg-slate-50/60 py-2 pl-10 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              <label htmlFor="history-sort" className="text-xs font-medium text-slate-500">
                Sort by
              </label>
              <select
                id="history-sort"
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value as "newest" | "oldest");
                  setPage(1);
                }}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
              </select>
            </div>
          </div>

          {!loading && !errorMessage && (
            <p className="mt-3 text-xs text-slate-500">
              Showing{" "}
              <span className="font-semibold text-slate-700">{items.length}</span> of{" "}
              <span className="font-semibold text-slate-700">{total}</span>{" "}
              {total === 1 ? "submission" : "submissions"}
              {debouncedSearch ? ` matching "${debouncedSearch}"` : ""}
            </p>
          )}
        </section>

        {/* States: Loading / Error / Empty / Results */}
        {loading ? (
          <HistorySkeleton />
        ) : errorMessage ? (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-card"
          >
            <AlertCircle className="mx-auto h-10 w-10 text-rose-500" aria-hidden="true" />
            <h2 className="mt-3 text-base font-semibold text-slate-900">
              Failed to load submission history
            </h2>
            <p className="mt-1 text-sm text-slate-600">{errorMessage}</p>
            <button
              type="button"
              onClick={loadHistory}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-card">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
              <Inbox className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              {debouncedSearch ? "No matching analyses found" : "No analysis history yet"}
            </h2>
            <p className="mt-1.5 max-w-md mx-auto text-sm text-slate-600">
              {debouncedSearch
                ? "Try adjusting your search keywords or clear the search filter."
                : "Submit 10 texts on the New Analysis dashboard to generate and store your first combined insight."}
            </p>
            <div className="mt-5 flex justify-center gap-3">
              {debouncedSearch ? (
                <button
                  type="button"
                  onClick={() => setSearchInput("")}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Clear Search
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate("/dashboard")}
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                  Create New Analysis
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-4">
              {items.map((item) => {
                const isExpanded = Boolean(expandedIds[item.id]);
                return (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card transition-shadow hover:shadow-elevated"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        <span>{new Date(item.created_at).toLocaleString()}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 border border-indigo-100 tabular-nums">
                          {item.analysis_word_count} analysis words
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 tabular-nums">
                          {item.total_input_words.toLocaleString()} input words
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                          {item.text_count} texts
                        </span>
                      </div>
                    </div>

                    <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                      {isExpanded ? item.analysis : item.analysis_preview}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
                      <button
                        type="button"
                        onClick={() => toggleExpand(item.id)}
                        aria-expanded={isExpanded}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
                      >
                        <ChevronDown
                          className={`h-3.5 w-3.5 transition-transform ${
                            isExpanded ? "rotate-180" : ""
                          }`}
                          aria-hidden="true"
                        />
                        {isExpanded ? "Collapse Preview" : "Expand Full Analysis"}
                      </button>

                      <button
                        type="button"
                        onClick={() => navigate(`/results/${item.id}`)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-600"
                      >
                        View Details
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            {totalPages > 1 && (
              <nav
                aria-label="Pagination"
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-card"
              >
                <p className="text-xs font-medium text-slate-600">
                  Page {page} of {totalPages}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </nav>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
