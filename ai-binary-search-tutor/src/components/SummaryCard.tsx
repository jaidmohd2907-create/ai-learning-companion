import { motion } from "framer-motion";
import { Award, BarChart3, Play, RotateCcw } from "lucide-react";
import type { Label, SummaryPayload } from "../shared/types";
import { GradientButton } from "./ui/GradientButton";
import { StatusBadge, type BadgeTone } from "./ui/StatusBadge";

const LABEL_TONE: Record<Label, BadgeTone> = {
  "Demonstrated Understanding": "emerald",
  Developing: "amber",
  "Getting Started": "slate",
};

interface Props {
  summary: SummaryPayload;
  onNewRun: () => void;
  onOpenVisualizer?: () => void;
  onOpenDashboard?: () => void;
}

/** Run summary card: understanding label badge, evidence-based why, one next step, actions. */
export function SummaryCard({ summary, onNewRun, onOpenVisualizer, onOpenDashboard }: Props) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      aria-labelledby="summary-heading"
      className="rounded-2xl border p-4 sm:p-5"
      style={{
        backgroundColor: "var(--brand-soft)",
        borderColor: "var(--brand-border)",
        boxShadow: "var(--shadow-sm)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4" style={{ color: "var(--brand-text)" }} aria-hidden="true" />
          <h3
            id="summary-heading"
            className="text-xs font-bold uppercase tracking-wider"
            style={{ color: "var(--brand-text)" }}
          >
            Run Summary
          </h3>
        </div>
        <StatusBadge tone={LABEL_TONE[summary.label]} solid>
          {summary.label}
        </StatusBadge>
      </div>

      <div className="mt-3.5 space-y-2.5 text-sm leading-relaxed" style={{ color: "var(--text)" }}>
        <p>
          <span className="font-bold" style={{ color: "var(--brand-text)" }}>
            Evidence:{" "}
          </span>
          {summary.evidence}
        </p>
        <p>
          <span className="font-bold" style={{ color: "var(--brand-text)" }}>
            Next step:{" "}
          </span>
          {summary.nextStep}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <GradientButton
          variant="primary"
          size="sm"
          leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
          onClick={onNewRun}
        >
          Start New Run
        </GradientButton>
        {onOpenVisualizer && (
          <GradientButton
            variant="secondary"
            size="sm"
            leftIcon={<Play className="h-3.5 w-3.5" />}
            onClick={onOpenVisualizer}
          >
            Animate in Visualizer
          </GradientButton>
        )}
        {onOpenDashboard && (
          <GradientButton
            variant="secondary"
            size="sm"
            leftIcon={<BarChart3 className="h-3.5 w-3.5" />}
            onClick={onOpenDashboard}
          >
            View Dashboard
          </GradientButton>
        )}
      </div>
    </motion.section>
  );
}
