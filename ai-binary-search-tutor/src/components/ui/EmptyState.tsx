import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { cn } from "../../utils/cn";

interface Props {
  icon: ReactNode;
  title: string;
  description: string;
  actions?: ReactNode;
  className?: string;
}

/** Refined empty state for dashboards, tables, and fresh workspaces. */
export function EmptyState({ icon, title, description, actions, className }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-10 text-center",
        className,
      )}
      style={{
        borderColor: "var(--border-strong)",
        backgroundColor: "var(--surface-muted)",
      }}
    >
      <div
        className="flex h-12 w-12 items-center justify-center rounded-2xl border"
        style={{
          backgroundColor: "var(--brand-soft)",
          borderColor: "var(--brand-border)",
          color: "var(--brand-text)",
        }}
        aria-hidden="true"
      >
        {icon}
      </div>
      <h3 className="mt-4 text-base font-bold" style={{ color: "var(--text)" }}>
        {title}
      </h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
        {description}
      </p>
      {actions && <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">{actions}</div>}
    </motion.div>
  );
}
