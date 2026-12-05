import { motion } from "framer-motion";
import { Target } from "lucide-react";
import { CONCEPT_CARD } from "../shared/conceptCard";
import { DEFAULT_PROBLEM, type PracticeProblem } from "../shared/problems";
import { GlassCard } from "./ui/GlassCard";
import { StatusBadge } from "./ui/StatusBadge";

interface Props {
  problem?: PracticeProblem;
  inspectedMids?: number[];
  /** Only highlight the target cell after the run completes so we never spoil during an active run! */
  revealTargetHighlight?: boolean;
}

/** Sticky practice-problem card: always visible, array cells with zero-based indices. */
export function ProblemCard({
  problem = DEFAULT_PROBLEM,
  inspectedMids,
  revealTargetHighlight = false,
}: Props) {
  return (
    <GlassCard as="section" aria-labelledby="problem-heading" className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundImage: "var(--brand-gradient)" }}
            aria-hidden="true"
          />
          <h2
            id="problem-heading"
            className="text-[11px] font-bold uppercase tracking-wider"
            style={{ color: "var(--brand-text)" }}
          >
            Sorted Array
          </h2>
        </div>

        <StatusBadge
          tone="emerald"
          icon={<Target className="h-3 w-3" aria-hidden="true" />}
          className="font-mono-num"
        >
          Target: {problem.target}
        </StatusBadge>
      </div>

      <p className="mt-1.5 text-xs" style={{ color: "var(--text-muted)" }}>
        {problem.title} · {CONCEPT_CARD.practiceProblem.assumptions}
      </p>

      <div className="mt-3.5 overflow-x-auto pb-1.5" role="group" aria-label="Sorted array with zero-based indices">
        <ol className="flex min-w-max gap-1.5">
          {problem.array.map((v, i) => {
            const inspected = inspectedMids?.includes(i);
            const isTargetFound = revealTargetHighlight && v === problem.target;

            let boxStyle: React.CSSProperties = {
              backgroundColor: "var(--surface-muted)",
              borderColor: "var(--border-strong)",
              color: "var(--text)",
            };
            if (isTargetFound) {
              boxStyle = {
                backgroundColor: "var(--found-bg)",
                borderColor: "var(--found-border)",
                color: "var(--found-text)",
                borderWidth: "2px",
                boxShadow: "0 0 16px -4px rgba(16, 185, 129, 0.55)",
              };
            } else if (inspected) {
              boxStyle = {
                backgroundColor: "var(--brand-soft)",
                borderColor: "var(--brand-border)",
                color: "var(--brand-text)",
                borderWidth: "1.5px",
              };
            }

            return (
              <li key={i} className="flex w-10 flex-col items-center sm:w-11">
                <motion.span
                  whileHover={{ y: -2, scale: 1.04 }}
                  transition={{ duration: 0.14 }}
                  className="font-mono-num flex h-10 w-10 items-center justify-center rounded-xl border text-xs font-bold sm:text-sm"
                  style={boxStyle}
                  aria-label={`index ${i}, value ${v}${isTargetFound ? " (found target)" : ""}`}
                >
                  {v}
                </motion.span>
                <span
                  className="font-mono-num mt-1 text-[10px] font-semibold"
                  style={{ color: "var(--text-muted)" }}
                >
                  {i}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      <div
        className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-[11px]"
        style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
      >
        <span>
          <strong className="font-mono-num" style={{ color: "var(--text-secondary)" }}>
            n = {problem.array.length}
          </strong>{" "}
          · indices <span className="font-mono-num">0..{problem.array.length - 1}</span>
        </span>
        <span className="font-mono-num">O(log n) · O(1)</span>
      </div>
    </GlassCard>
  );
}
