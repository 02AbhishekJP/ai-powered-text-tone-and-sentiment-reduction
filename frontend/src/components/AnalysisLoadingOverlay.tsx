import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";

const STATUS_MESSAGES = [
  "Validating submitted texts...",
  "Analyzing your content...",
  "Preparing combined insights...",
];

export function AnalysisLoadingOverlay() {
  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setMessageIndex((prev) => (prev + 1) % STATUS_MESSAGES.length);
    }, 2000);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 px-4 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-elevated">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          <Sparkles className="h-6 w-6 animate-pulse" aria-hidden="true" />
        </div>
        <h3 className="mt-4 text-base font-semibold text-slate-900">
          Generating Combined AI Analysis
        </h3>
        <p className="mt-1.5 text-sm font-medium text-indigo-600">
          {STATUS_MESSAGES[messageIndex]}
        </p>

        {/* Indeterminate progress indicator (never displays fabricated percentages) */}
        <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div className="h-full w-1/3 animate-[indeterminate_1.4s_ease-in-out_infinite] rounded-full bg-indigo-600" />
        </div>

        <p className="mt-4 text-xs text-slate-500">
          Synthesizing recurring themes, overall tone, and key takeaways under 100 words.
        </p>
      </div>
      <style>{`
        @keyframes indeterminate {
          0% { transform: translateX(-110%); }
          100% { transform: translateX(340%); }
        }
      `}</style>
    </div>
  );
}
