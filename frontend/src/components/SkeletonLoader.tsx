export function HistorySkeleton() {
  return (
    <div className="space-y-4" aria-label="Loading submission history">
      {Array.from({ length: 4 }).map((_, idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-xl border border-slate-200 bg-white p-5 shadow-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="h-4 w-40 rounded bg-slate-200" />
            <div className="flex gap-2">
              <div className="h-6 w-24 rounded-full bg-slate-100" />
              <div className="h-6 w-24 rounded-full bg-slate-100" />
            </div>
          </div>
          <div className="mt-3 space-y-2">
            <div className="h-3.5 w-full rounded bg-slate-100" />
            <div className="h-3.5 w-4/5 rounded bg-slate-100" />
          </div>
          <div className="mt-4 flex justify-end">
            <div className="h-8 w-28 rounded-lg bg-slate-200" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ResultSkeleton() {
  return (
    <div className="space-y-6" aria-label="Loading analysis results">
      <div className="animate-pulse rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
        <div className="h-5 w-48 rounded bg-slate-200" />
        <div className="mt-4 space-y-2.5">
          <div className="h-4 w-full rounded bg-slate-100" />
          <div className="h-4 w-11/12 rounded bg-slate-100" />
          <div className="h-4 w-3/4 rounded bg-slate-100" />
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, idx) => (
          <div
            key={idx}
            className="animate-pulse rounded-xl border border-slate-200 bg-white p-5 shadow-card"
          >
            <div className="h-4 w-28 rounded bg-slate-200" />
            <div className="mt-3 h-14 rounded bg-slate-100" />
          </div>
        ))}
      </div>
    </div>
  );
}
