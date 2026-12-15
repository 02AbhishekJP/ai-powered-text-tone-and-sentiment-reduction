import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { useToast } from "../context/ToastContext";
import { ToastVariant } from "../types";

const VARIANT_STYLES: Record<
  ToastVariant,
  { container: string; iconColor: string; Icon: typeof CheckCircle2 }
> = {
  success: {
    container: "border-emerald-200 bg-white text-slate-900",
    iconColor: "text-emerald-600",
    Icon: CheckCircle2,
  },
  error: {
    container: "border-rose-200 bg-white text-slate-900",
    iconColor: "text-rose-600",
    Icon: AlertCircle,
  },
  warning: {
    container: "border-amber-200 bg-white text-slate-900",
    iconColor: "text-amber-600",
    Icon: AlertTriangle,
  },
  info: {
    container: "border-indigo-200 bg-white text-slate-900",
    iconColor: "text-indigo-600",
    Icon: Info,
  },
};

export function ToastContainer() {
  const { toasts, dismissToast } = useToast();
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const { container, iconColor, Icon } = VARIANT_STYLES[toast.variant];
          return (
            <motion.div
              key={toast.id}
              role="status"
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.18 }}
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-elevated ${container}`}
            >
              <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${iconColor}`} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                    {toast.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
                aria-label="Dismiss notification"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
