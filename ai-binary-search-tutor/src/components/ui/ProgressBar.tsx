import { motion } from "framer-motion";
import { cn } from "../../utils/cn";

export type ProgressTone = "brand" | "emerald" | "amber" | "sky";

interface Props {
  value: number; // 0..100
  tone?: ProgressTone;
  height?: "sm" | "md";
  label?: string;
  showValue?: boolean;
  className?: string;
}

const FILL_STYLE: Record<ProgressTone, string> = {
  brand: "var(--brand-gradient)",
  emerald: "linear-gradient(90deg, #10b981 0%, #34d399 100%)",
  amber: "linear-gradient(90deg, #f59e0b 0%, #fbbf24 100%)",
  sky: "linear-gradient(90deg, #0284c7 0%, #38bdf8 100%)",
};

/** Smooth Framer Motion animated progress bar. */
export function ProgressBar({
  value,
  tone = "brand",
  height = "sm",
  label,
  showValue = false,
  className,
}: Props) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));

  return (
    <div className={cn("w-full", className)}>
      {(label || showValue) && (
        <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-medium">
          {label && <span style={{ color: "var(--text-secondary)" }}>{label}</span>}
          {showValue && (
            <span className="font-mono-num font-semibold" style={{ color: "var(--text-muted)" }}>
              {clamped}%
            </span>
          )}
        </div>
      )}
      <div
        role="progressbar"
        aria-label={label ?? "Progress"}
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        className={cn(
          "w-full overflow-hidden rounded-full",
          height === "sm" ? "h-1.5" : "h-2.5",
        )}
        style={{ backgroundColor: "var(--border)" }}
      >
        <motion.div
          initial={false}
          animate={{ width: `${clamped}%` }}
          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          className="h-full rounded-full"
          style={{ backgroundImage: FILL_STYLE[tone] }}
        />
      </div>
    </div>
  );
}
