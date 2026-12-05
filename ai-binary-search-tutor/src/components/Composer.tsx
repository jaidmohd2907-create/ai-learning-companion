import { Eye, Lightbulb, RotateCcw, Send, Sparkles } from "lucide-react";
import { useState } from "react";
import { MAX_MESSAGE_LENGTH } from "../shared/sanitize";
import { GlassCard } from "./ui/GlassCard";
import { GradientButton } from "./ui/GradientButton";
import { Tooltip } from "./ui/Tooltip";

interface Props {
  disabled: boolean; // run complete
  loading: boolean;
  hintsRemaining: number;
  canReset: boolean;
  onSubmit: (message: string, showSolution: boolean) => void;
  onRequestHint: () => void;
  onReset: () => void;
}

const TRACE_TEMPLATE =
  "low=0, high=...\nIter 1: mid=..., a[mid]=..., decision: ...\nFinal: index ... (or not present), ... middle elements inspected.";

/** Modern AI assistant input bar with Hint, Submit, Show Solution, and Reset controls. */
export function Composer({
  disabled,
  loading,
  hintsRemaining,
  canReset,
  onSubmit,
  onRequestHint,
  onReset,
}: Props) {
  const [text, setText] = useState("");

  const submit = (showSolution: boolean) => {
    if (disabled || loading) return;
    onSubmit(text, showSolution);
    setText("");
  };

  const hintDisabled = disabled || loading || hintsRemaining <= 0;

  return (
    <GlassCard className="p-3.5 sm:p-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(false);
        }}
      >
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="learner-input"
            className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider"
            style={{ color: "var(--brand-text)" }}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Your Binary Search Trace
          </label>

          {!disabled && text.length === 0 && (
            <button
              type="button"
              onClick={() => setText(TRACE_TEMPLATE)}
              className="cursor-pointer rounded-lg border px-2 py-0.5 text-[11px] font-medium transition-colors hover:bg-[var(--surface-hover)]"
              style={{
                borderColor: "var(--border)",
                color: "var(--text-muted)",
              }}
            >
              Insert trace outline
            </button>
          )}
        </div>

        <textarea
          id="learner-input"
          rows={3}
          maxLength={MAX_MESSAGE_LENGTH}
          value={text}
          disabled={disabled || loading}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit(false);
            }
          }}
          aria-describedby="input-help"
          placeholder={
            disabled
              ? "Run complete — click Reset / Start New Run to trace again."
              : "Walk through initial low/high, each mid and a[mid], how bounds update, final result, and total mids checked…"
          }
          className="edu-input w-full resize-y px-3.5 py-2.5 text-sm leading-relaxed"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
          {/* Primary & Secondary Action Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <GradientButton
              type="submit"
              variant="primary"
              size="sm"
              loading={loading}
              disabled={disabled}
              leftIcon={<Send className="h-3.5 w-3.5" />}
            >
              {loading ? "Evaluating…" : "Submit"}
            </GradientButton>

            <Tooltip
              content={
                hintsRemaining > 0
                  ? `Request Socratic guidance (${hintsRemaining} hint${hintsRemaining === 1 ? "" : "s"} left — uses 1 turn)`
                  : "All hints used for this run"
              }
            >
              <GradientButton
                type="button"
                variant="secondary"
                size="sm"
                disabled={hintDisabled}
                onClick={onRequestHint}
                leftIcon={<Lightbulb className="h-3.5 w-3.5" style={{ color: "var(--mid-border)" }} />}
              >
                Hint ({hintsRemaining})
              </GradientButton>
            </Tooltip>

            <Tooltip content="Reveal the full reference trace immediately (ends this run)">
              <GradientButton
                type="button"
                variant="emerald"
                size="sm"
                disabled={disabled || loading}
                onClick={() => submit(true)}
                leftIcon={<Eye className="h-3.5 w-3.5" />}
              >
                Show Solution
              </GradientButton>
            </Tooltip>

            <Tooltip content="Reset conversation, counters, and state token">
              <GradientButton
                type="button"
                variant="ghost"
                size="sm"
                disabled={!canReset || loading}
                onClick={onReset}
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              >
                Reset
              </GradientButton>
            </Tooltip>
          </div>

          <p id="input-help" className="font-mono-num text-[11px]" style={{ color: "var(--text-muted)" }}>
            {text.length}/{MAX_MESSAGE_LENGTH} · Enter ↵
          </p>
        </div>
      </form>
    </GlassCard>
  );
}
