import { AlertCircle, CheckCircle2, Clock } from "lucide-react";
import { WordValidationState } from "../types";
import { MAX_INPUT_WORDS } from "../utils/wordCounter";

interface TextInputCardProps {
  index: number;
  value: string;
  validation: WordValidationState;
  disabled?: boolean;
  onChange: (index: number, nextValue: string) => void;
}

export function TextInputCard({
  index,
  value,
  validation,
  disabled = false,
  onChange,
}: TextInputCardProps) {
  const labelNumber = String(index + 1).padStart(2, "0");
  const inputId = `text-input-${labelNumber}`;
  const helperId = `text-helper-${labelNumber}`;

  const statusStyles = {
    empty: {
      card: "border-slate-200 bg-white",
      textarea: "border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20",
      badge: "bg-slate-100 text-slate-600",
      text: "text-slate-500",
    },
    below_min: {
      card: "border-amber-300 bg-white",
      textarea: "border-amber-300 focus:border-amber-500 focus:ring-amber-500/20",
      badge: "bg-amber-50 text-amber-700 border border-amber-200",
      text: "text-amber-700",
    },
    valid: {
      card: "border-emerald-300 bg-white",
      textarea: "border-emerald-400 focus:border-emerald-500 focus:ring-emerald-500/20",
      badge: "bg-emerald-50 text-emerald-700 border border-emerald-200",
      text: "text-emerald-700",
    },
    exceeded: {
      card: "border-rose-300 bg-white",
      textarea: "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20",
      badge: "bg-rose-50 text-rose-700 border border-rose-200",
      text: "text-rose-700",
    },
  }[validation.status];

  return (
    <div
      className={`flex flex-col rounded-xl border p-4 shadow-card transition-colors ${statusStyles.card}`}
    >
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <label htmlFor={inputId} className="text-sm font-semibold text-slate-900">
          Text {labelNumber}
        </label>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums ${statusStyles.badge}`}
        >
          {validation.status === "valid" && (
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {validation.status === "below_min" && (
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {validation.status === "exceeded" && (
            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {validation.wordCount} / {MAX_INPUT_WORDS} words
        </span>
      </div>

      <textarea
        id={inputId}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(index, e.target.value)}
        rows={6}
        aria-describedby={helperId}
        aria-invalid={validation.status === "exceeded"}
        placeholder={`Enter or paste Text ${labelNumber} here (150–250 words; recommended ~200 words)...`}
        className={`w-full resize-y rounded-lg border bg-slate-50/40 px-3.5 py-2.5 text-sm leading-relaxed text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60 ${statusStyles.textarea}`}
      />

      <div className="mt-2 flex items-center justify-between gap-2">
        <p id={helperId} className={`text-xs font-medium ${statusStyles.text}`}>
          {validation.message}
        </p>
        <span className="text-[11px] text-slate-400">Min 150 · Max 250</span>
      </div>
    </div>
  );
}
