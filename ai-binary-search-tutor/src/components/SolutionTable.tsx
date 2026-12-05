import { motion } from "framer-motion";
import { CheckCircle2, Play, XCircle } from "lucide-react";
import type { TraceResult } from "../shared/trace";
import { GradientButton } from "./ui/GradientButton";

interface Props {
  trace: TraceResult;
  onAnimateTrace?: () => void;
}

/** Reference solution rendered as a clean SaaS trace table plus outcome strip. */
export function SolutionTable({ trace, onAnimateTrace }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="overflow-hidden rounded-2xl border shadow-sm"
      style={{
        backgroundColor: "var(--surface)",
        borderColor: "var(--found-border)",
      }}
    >
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3"
        style={{
          backgroundColor: "var(--success-bg)",
          borderColor: "var(--found-border)",
        }}
      >
        <p className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--found-text)" }}>
          Reference Binary Search Trace
        </p>
        {onAnimateTrace && (
          <GradientButton
            variant="secondary"
            size="xs"
            leftIcon={<Play className="h-3 w-3" />}
            onClick={onAnimateTrace}
          >
            Animate in Visualizer
          </GradientButton>
        )}
      </div>

      <div className="overflow-x-auto px-4 py-2">
        <table className="w-full min-w-[28rem] border-collapse text-sm">
          <thead>
            <tr
              className="border-b text-left text-[11px] font-bold uppercase tracking-wider"
              style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
            >
              <th scope="col" className="px-2.5 py-2">Iter</th>
              <th scope="col" className="px-2.5 py-2">Low</th>
              <th scope="col" className="px-2.5 py-2">High</th>
              <th scope="col" className="px-2.5 py-2">Mid</th>
              <th scope="col" className="px-2.5 py-2">a[mid]</th>
              <th scope="col" className="px-2.5 py-2">Decision</th>
            </tr>
          </thead>
          <tbody>
            {trace.steps.map((s) => (
              <tr
                key={s.iter}
                className="border-b last:border-0 transition-colors hover:bg-[var(--surface-hover)]"
                style={{ borderColor: "var(--border)" }}
              >
                <td className="font-mono-num px-2.5 py-2 font-bold">{s.iter}</td>
                <td className="font-mono-num px-2.5 py-2 font-semibold" style={{ color: "var(--low-text)" }}>
                  {s.low}
                </td>
                <td className="font-mono-num px-2.5 py-2 font-semibold" style={{ color: "var(--high-text)" }}>
                  {s.high}
                </td>
                <td className="font-mono-num px-2.5 py-2 font-bold" style={{ color: "var(--mid-text)" }}>
                  {s.mid}
                </td>
                <td className="font-mono-num px-2.5 py-2 font-semibold">{s.midValue}</td>
                <td className="px-2.5 py-2 text-xs sm:text-sm" style={{ color: "var(--text-secondary)" }}>
                  {s.decision}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div
        className="flex flex-wrap items-center gap-2 border-t px-4 py-2.5 text-xs sm:text-sm"
        style={{ backgroundColor: "var(--surface-muted)", borderColor: "var(--border)", color: "var(--text-secondary)" }}
      >
        {trace.found ? (
          <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: "var(--found-text)" }} aria-hidden="true" />
        ) : (
          <XCircle className="h-4 w-4 shrink-0" style={{ color: "var(--warn-chip)" }} aria-hidden="true" />
        )}
        <span>
          Final:{" "}
          {trace.found ? (
            <strong className="font-mono-num" style={{ color: "var(--found-text)" }}>
              found at index {trace.index}
            </strong>
          ) : (
            <strong>not present (low &gt; high)</strong>
          )}{" "}
          · <span className="font-mono-num font-semibold">{trace.midCount}</span> middle element
          {trace.midCount === 1 ? "" : "s"} inspected.
        </span>
      </div>
    </motion.div>
  );
}
