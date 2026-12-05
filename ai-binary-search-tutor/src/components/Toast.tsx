import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from "lucide-react";

export interface Toast {
  id: number;
  text: string;
  tone: "success" | "error" | "warn" | "info";
}

const TONE_META: Record<
  Toast["tone"],
  { bg: string; border: string; iconColor: string; Icon: typeof Info }
> = {
  success: {
    bg: "var(--surface-elevated)",
    border: "var(--found-border)",
    iconColor: "var(--found-text)",
    Icon: CheckCircle2,
  },
  error: {
    bg: "var(--surface-elevated)",
    border: "var(--danger-border)",
    iconColor: "var(--danger-chip)",
    Icon: AlertCircle,
  },
  warn: {
    bg: "var(--surface-elevated)",
    border: "var(--warn-border)",
    iconColor: "var(--warn-chip)",
    Icon: AlertTriangle,
  },
  info: {
    bg: "var(--surface-elevated)",
    border: "var(--brand-border)",
    iconColor: "var(--brand-text)",
    Icon: Info,
  },
};

/** Animated glassmorphic toast notifications for success, warnings, and errors. */
export function ToastStack({ toasts }: { toasts: Toast[] }) {
  return (
    <div
      className="pointer-events-none fixed bottom-5 right-5 z-50 flex w-[calc(100%-2.5rem)] max-w-sm flex-col gap-2.5 sm:w-full"
      aria-live="assertive"
    >
      <AnimatePresence mode="popLayout">
        {toasts.map((t) => {
          const meta = TONE_META[t.tone];
          const Icon = meta.Icon;
          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              role="alert"
              className="pointer-events-auto flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium backdrop-blur-xl"
              style={{
                backgroundColor: meta.bg,
                borderColor: meta.border,
                color: "var(--text)",
                boxShadow: "var(--shadow-lg)",
              }}
            >
              <Icon className="mt-0.5 h-4 w-4 shrink-0" style={{ color: meta.iconColor }} aria-hidden="true" />
              <span className="leading-snug">{t.text}</span>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
