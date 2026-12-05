import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Lightbulb,
  MessageSquare,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { FALLBACK_BANNER } from "../engine/fallback";
import { isAiDegraded, shortAiLabel } from "../shared/aiStatus";
import type { AiStatus } from "../shared/types";
import { GlassCard } from "./ui/GlassCard";
import { ProgressBar } from "./ui/ProgressBar";
import { StatusBadge } from "./ui/StatusBadge";
import { Tooltip } from "./ui/Tooltip";

interface Props {
  turn: number;
  maxTurns: number;
  hintsGiven: number;
  maxHints: number;
  clarificationUsed: boolean;
  status: "active" | "complete";
  fallbackMode: boolean;
  aiStatus?: AiStatus | null;
  onRecheckAi?: () => void;
  recheckingAi?: boolean;
}

/** Compact session learning panel: turn count, hint count, clarification status & progress. */
export function StatusStrip({
  turn,
  maxTurns,
  hintsGiven,
  maxHints,
  clarificationUsed,
  status,
  fallbackMode,
  aiStatus,
  onRecheckAi,
  recheckingAi = false,
}: Props) {
  const isComplete = status === "complete";
  const shownTurn = isComplete ? maxTurns : Math.min(turn, maxTurns);
  const completedTurns = isComplete ? maxTurns : Math.max(0, shownTurn - 1);
  const progressPct = isComplete ? 100 : Math.round((completedTurns / maxTurns) * 100);

  return (
    <GlassCard className="p-4" aria-label="Session status">
      <div role="status" aria-live="polite">
        <div className="flex items-center justify-between gap-2">
          <span
            className="text-[11px] font-bold uppercase tracking-wider"
            style={{ color: "var(--brand-text)" }}
          >
            Session Progress
          </span>
          <StatusBadge
            tone={isComplete ? "emerald" : "purple"}
            dot
            icon={isComplete ? <CheckCircle2 className="h-3 w-3" /> : undefined}
          >
            {isComplete ? "Run Complete" : `Turn ${shownTurn} of ${maxTurns}`}
          </StatusBadge>
        </div>

        {/* 3 Compact Metric Tiles */}
        <div className="mt-3 grid grid-cols-3 gap-2">
          <div
            className="rounded-xl border px-2.5 py-2 text-center"
            style={{ backgroundColor: "var(--surface-muted)", borderColor: "var(--border)" }}
          >
            <div className="flex items-center justify-center gap-1 text-[10px] font-semibold uppercase" style={{ color: "var(--text-muted)" }}>
              <MessageSquare className="h-3 w-3" aria-hidden="true" />
              Turns
            </div>
            <p className="font-mono-num mt-0.5 text-sm font-bold" style={{ color: "var(--text)" }}>
              {shownTurn}/{maxTurns}
            </p>
          </div>

          <div
            className="rounded-xl border px-2.5 py-2 text-center"
            style={{
              backgroundColor: hintsGiven > 0 ? "var(--warn-bg)" : "var(--surface-muted)",
              borderColor: hintsGiven > 0 ? "var(--warn-border)" : "var(--border)",
            }}
          >
            <div
              className="flex items-center justify-center gap-1 text-[10px] font-semibold uppercase"
              style={{ color: hintsGiven > 0 ? "var(--warn-text)" : "var(--text-muted)" }}
            >
              <Lightbulb className="h-3 w-3" aria-hidden="true" />
              Hints
            </div>
            <p
              className="font-mono-num mt-0.5 text-sm font-bold"
              style={{ color: hintsGiven > 0 ? "var(--warn-text)" : "var(--text)" }}
            >
              {hintsGiven}/{maxHints}
            </p>
          </div>

          <div
            className="rounded-xl border px-2.5 py-2 text-center"
            style={{
              backgroundColor: clarificationUsed ? "var(--info-bg)" : "var(--surface-muted)",
              borderColor: clarificationUsed ? "var(--info-border)" : "var(--border)",
            }}
          >
            <div
              className="flex items-center justify-center gap-1 text-[10px] font-semibold uppercase"
              style={{ color: clarificationUsed ? "var(--info-text)" : "var(--text-muted)" }}
            >
              <HelpCircle className="h-3 w-3" aria-hidden="true" />
              Clarify
            </div>
            <p
              className="mt-0.5 text-xs font-bold"
              style={{ color: clarificationUsed ? "var(--info-text)" : "var(--text)" }}
            >
              {clarificationUsed ? "Used" : "Ready"}
            </p>
          </div>
        </div>

        <ProgressBar
          value={isComplete ? 100 : Math.max(progressPct, 10)}
          tone={isComplete ? "emerald" : "brand"}
          className="mt-3"
        />

        {/* AI provider status: precise, non-secret diagnostics with a recheck action */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <Tooltip
            content={
              aiStatus?.status === "ok"
                ? `Live AI responses are enabled (${aiStatus.model || "Gemini"}). The server-side key is never sent to this browser.`
                : "Turn limits, hints, output guards and signed state still apply while the labelled fallback tutor handles this run."
            }
          >
            <StatusBadge
              tone={isAiDegraded(aiStatus) ? "amber" : "emerald"}
              dot
            >
              {shortAiLabel(aiStatus)}
            </StatusBadge>
          </Tooltip>

          {isAiDegraded(aiStatus) && onRecheckAi && (
            <button
              type="button"
              onClick={onRecheckAi}
              disabled={recheckingAi}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors hover:bg-[var(--surface-hover)] disabled:cursor-wait disabled:opacity-60"
              style={{
                borderColor: "var(--border-strong)",
                color: "var(--text-secondary)",
                backgroundColor: "var(--surface)",
              }}
            >
              <RefreshCw
                className={`h-3 w-3 ${recheckingAi ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              Recheck AI
            </button>
          )}
        </div>

        {(aiStatus?.status === "fallback" || (fallbackMode && !aiStatus)) && (
          <div
            className="mt-2.5 flex items-start gap-2 rounded-xl border px-3 py-2 text-xs font-medium"
            style={{
              backgroundColor: "var(--warn-bg)",
              borderColor: "var(--warn-border)",
              color: "var(--warn-text)",
            }}
            role="status"
          >
            {aiStatus?.code === "invalid_api_key" || aiStatus?.code === "permission_denied" ? (
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{aiStatus?.message ?? FALLBACK_BANNER}</span>
          </div>
        )}
      </div>
    </GlassCard>
  );
}
