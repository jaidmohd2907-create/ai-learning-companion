import type { ReactNode } from "react";
import { cn } from "../../utils/cn";

export type BadgeTone = "purple" | "blue" | "amber" | "orange" | "emerald" | "rose" | "slate";

interface Props {
  children: ReactNode;
  tone?: BadgeTone;
  dot?: boolean;
  solid?: boolean;
  icon?: ReactNode;
  className?: string;
}

const SOFT_STYLES: Record<BadgeTone, React.CSSProperties> = {
  purple: { backgroundColor: "var(--brand-soft)", borderColor: "var(--brand-border)", color: "var(--brand-text)" },
  blue: { backgroundColor: "var(--low-bg)", borderColor: "var(--low-border)", color: "var(--low-text)" },
  amber: { backgroundColor: "var(--warn-bg)", borderColor: "var(--warn-border)", color: "var(--warn-text)" },
  orange: { backgroundColor: "var(--hint2-bg)", borderColor: "var(--hint2-border)", color: "var(--hint2-text)" },
  emerald: { backgroundColor: "var(--found-bg)", borderColor: "var(--found-border)", color: "var(--found-text)" },
  rose: { backgroundColor: "var(--danger-bg)", borderColor: "var(--danger-border)", color: "var(--danger-text)" },
  slate: { backgroundColor: "var(--surface-muted)", borderColor: "var(--border-strong)", color: "var(--text-secondary)" },
};

const SOLID_BG: Record<BadgeTone, string> = {
  purple: "var(--brand)",
  blue: "var(--low-badge)",
  amber: "var(--warn-chip)",
  orange: "var(--hint2-chip)",
  emerald: "var(--found-badge)",
  rose: "var(--danger-chip)",
  slate: "var(--text-muted)",
};

/** Refined SaaS pill badge with optional status dot or icon. */
export function StatusBadge({
  children,
  tone = "slate",
  dot = false,
  solid = false,
  icon,
  className,
}: Props) {
  const style: React.CSSProperties = solid
    ? { backgroundColor: SOLID_BG[tone], borderColor: "transparent", color: "#ffffff" }
    : SOFT_STYLES[tone];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide",
        className,
      )}
      style={style}
    >
      {dot && (
        <span
          className="h-1.5 w-1.5 rounded-full"
          style={{ backgroundColor: solid ? "#ffffff" : SOLID_BG[tone] }}
          aria-hidden="true"
        />
      )}
      {icon && <span className="inline-flex shrink-0 items-center">{icon}</span>}
      <span>{children}</span>
    </span>
  );
}
