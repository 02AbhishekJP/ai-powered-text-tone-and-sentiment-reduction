import { useState } from "react";
import { ChevronDown, FileText } from "lucide-react";
import { SubmissionText } from "../types";

interface AccordionTextListProps {
  texts: SubmissionText[];
}

export function AccordionTextList({ texts }: AccordionTextListProps) {
  const [openItems, setOpenItems] = useState<Record<number, boolean>>({ 1: true });

  const allExpanded = texts.every((item) => Boolean(openItems[item.text_number]));

  const toggleItem = (textNumber: number) => {
    setOpenItems((prev) => ({ ...prev, [textNumber]: !prev[textNumber] }));
  };

  const toggleAll = () => {
    const nextState: Record<number, boolean> = {};
    for (const item of texts) {
      nextState[item.text_number] = !allExpanded;
    }
    setOpenItems(nextState);
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <FileText className="h-5 w-5 text-indigo-600" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Original Submitted Texts ({texts.length})
            </h2>
            <p className="text-xs text-slate-500">
              Expand each entry to inspect the exact stored source text and verified word count.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={toggleAll}
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
        >
          {allExpanded ? "Collapse All" : "Expand All"}
        </button>
      </div>

      <div className="divide-y divide-slate-200">
        {texts.map((item) => {
          const isOpen = Boolean(openItems[item.text_number]);
          const label = `Text ${String(item.text_number).padStart(2, "0")}`;
          return (
            <div key={item.id}>
              <button
                type="button"
                onClick={() => toggleItem(item.text_number)}
                aria-expanded={isOpen}
                className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-slate-50/80"
              >
                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold text-slate-900">{label}</span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 tabular-nums">
                    {item.word_count} words
                  </span>
                </div>
                <ChevronDown
                  className={`h-4 w-4 text-slate-500 transition-transform duration-150 ${
                    isOpen ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>
              {isOpen && (
                <div className="border-t border-slate-100 bg-slate-50/50 px-5 py-4">
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                    {item.content}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
