import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Target,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { buildVisualizerTimeline } from "../engine/visualizerEngine";
import { isSameProblem, type PracticeProblem } from "../shared/problems";
import { ProblemPicker } from "./ProblemPicker";
import { GlassCard } from "./ui/GlassCard";
import { GradientButton } from "./ui/GradientButton";
import { ProgressBar } from "./ui/ProgressBar";
import { StatusBadge } from "./ui/StatusBadge";

interface Props {
  problem: PracticeProblem;
  onChangeProblem: (problem: PracticeProblem) => void;
  /** If an AI Tutor run is active on this exact problem, show a gentle anti-spoiler guard. */
  activeTutorProblem: PracticeProblem | null;
  onTryInPractice?: (problem: PracticeProblem) => void;
  solvedIds?: Set<string>;
}

const SPEED_OPTIONS = [
  { label: "0.75×", ms: 2000 },
  { label: "1×", ms: 1400 },
  { label: "1.5×", ms: 900 },
];

export function Visualizer({
  problem,
  onChangeProblem,
  activeTutorProblem,
  onTryInPractice,
  solvedIds,
}: Props) {
  const timeline = useMemo(
    () => buildVisualizerTimeline(problem.array, problem.target),
    [problem.array, problem.target],
  );
  const [frameIdx, setFrameIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(1400);
  const [spoilerUnlocked, setSpoilerUnlocked] = useState(false);

  useEffect(() => {
    setFrameIdx(0);
    setPlaying(false);
    setSpoilerUnlocked(false);
  }, [problem]);

  const maxFrame = timeline.frames.length - 1;
  const frame = timeline.frames[Math.min(frameIdx, maxFrame)];
  const isAtEnd = frameIdx >= maxFrame;

  const isSpoilerGuarded =
    activeTutorProblem !== null &&
    isSameProblem(activeTutorProblem, problem) &&
    !spoilerUnlocked;

  useEffect(() => {
    if (!playing || isSpoilerGuarded) return;
    if (frameIdx >= maxFrame) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setFrameIdx((prev) => {
        if (prev >= maxFrame) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, speedMs);
    return () => window.clearTimeout(timer);
  }, [playing, frameIdx, maxFrame, speedMs, isSpoilerGuarded]);

  const handlePlayPause = () => {
    if (isAtEnd) {
      setFrameIdx(0);
      setPlaying(true);
    } else {
      setPlaying((p) => !p);
    }
  };

  const handleNext = () => {
    setPlaying(false);
    setFrameIdx((i) => Math.min(maxFrame, i + 1));
  };

  const handlePrev = () => {
    setPlaying(false);
    setFrameIdx((i) => Math.max(0, i - 1));
  };

  const handleReset = () => {
    setPlaying(false);
    setFrameIdx(0);
  };

  const eliminatedSet = useMemo(() => new Set(frame.eliminatedIndices), [frame.eliminatedIndices]);
  const newlyEliminatedSet = useMemo(() => new Set(frame.newlyEliminated), [frame.newlyEliminated]);

  const n = timeline.array.length;
  const rangePct = n > 0 ? Math.round((frame.activeRangeSize / n) * 100) : 0;
  const stepPct = maxFrame > 0 ? Math.round((frameIdx / maxFrame) * 100) : 100;
  const comparisonsCount = frame.completedIterations;

  return (
    <div className="flex flex-col gap-5">
      <ProblemPicker
        activeProblem={problem}
        onSelectProblem={onChangeProblem}
        solvedIds={solvedIds}
        switchHint="Explore any sorted array and step through every comparison."
      />

      {isSpoilerGuarded ? (
        <GlassCard elevated as="section" aria-labelledby="spoiler-guard-heading" className="p-8 text-center">
          <div
            className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border"
            style={{
              backgroundColor: "var(--warn-bg)",
              borderColor: "var(--warn-border)",
              color: "var(--warn-chip)",
            }}
            aria-hidden="true"
          >
            <Lock className="h-6 w-6" />
          </div>
          <h2 id="spoiler-guard-heading" className="mt-4 text-xl font-bold" style={{ color: "var(--text)" }}>
            Active AI Tutor Session Protected
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            You currently have an active AI Tutor run on <strong>{problem.title}</strong>. To preserve the{" "}
            <em>Teach, Don&apos;t Tell</em> experience, the Visualizer is shielded for this array until you
            finish — or pick a different problem above!
          </p>
          <div className="mt-5 flex justify-center">
            <GradientButton variant="secondary" size="sm" onClick={() => setSpoilerUnlocked(true)}>
              Unlock Visualizer Anyway
            </GradientButton>
          </div>
        </GlassCard>
      ) : (
        <>
          {/* Main Visualizer Arena */}
          <GlassCard elevated as="section" aria-labelledby="visualizer-stage-heading" className="p-5 sm:p-6">
            {/* Top Header Row: Title + Live Counters */}
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 id="visualizer-stage-heading" className="text-lg font-extrabold sm:text-xl">
                    Interactive Binary Search Visualizer
                  </h2>
                  <StatusBadge
                    tone={
                      frame.phase === "found"
                        ? "emerald"
                        : frame.phase === "not_found"
                          ? "amber"
                          : "purple"
                    }
                    dot
                  >
                    {frame.iteration === 0
                      ? "Ready"
                      : frame.phase === "found"
                        ? `Found · Iter ${frame.iteration}/${frame.totalIterations}`
                        : frame.phase === "not_found"
                          ? `Not Present · ${frame.totalIterations} Iters`
                          : `Iteration ${frame.iteration} / ${frame.totalIterations}`}
                  </StatusBadge>
                </div>
                <p className="mt-1 text-xs sm:text-sm" style={{ color: "var(--text-muted)" }}>
                  Watch how <span className="font-mono-num">mid = floor((low + high) / 2)</span> cuts the sorted search space in half each step.
                </p>
              </div>

              {/* Compact Telemetry Pills: Target + Comparisons + Step Progress */}
              <div className="flex flex-wrap items-center gap-2">
                <div
                  className="flex items-center gap-2 rounded-xl border px-3 py-1.5"
                  style={{ backgroundColor: "var(--found-bg)", borderColor: "var(--found-border)" }}
                >
                  <Target className="h-3.5 w-3.5" style={{ color: "var(--found-text)" }} aria-hidden="true" />
                  <span className="text-xs font-semibold" style={{ color: "var(--found-text)" }}>
                    Target <strong className="font-mono-num text-sm">{timeline.target}</strong>
                  </span>
                </div>

                <div
                  className="flex items-center gap-2 rounded-xl border px-3 py-1.5"
                  style={{ backgroundColor: "var(--surface-muted)", borderColor: "var(--border-strong)" }}
                >
                  <Activity className="h-3.5 w-3.5" style={{ color: "var(--brand-text)" }} aria-hidden="true" />
                  <span className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                    Comparisons:{" "}
                    <strong className="font-mono-num text-sm" style={{ color: "var(--text)" }}>
                      {comparisonsCount}
                    </strong>
                    <span className="font-mono-num ml-1 text-[11px]" style={{ color: "var(--text-muted)" }}>
                      / {timeline.trace.midCount}
                    </span>
                  </span>
                </div>
              </div>
            </div>

            {/* Pointer Legend + Dual Progress Indicators */}
            <div
              className="mt-5 grid gap-4 rounded-2xl border p-4 lg:grid-cols-[1.2fr_1fr]"
              style={{ backgroundColor: "var(--surface-muted)", borderColor: "var(--border)" }}
            >
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold" style={{ color: "var(--text-secondary)" }}>
                    Active Search Window:{" "}
                    <span className="font-mono-num font-bold" style={{ color: "var(--text)" }}>
                      {frame.activeRangeSize > 0 ? `[${frame.low} .. ${frame.high}]` : "Empty (low > high)"}
                    </span>
                  </span>
                  <span className="font-mono-num text-[11px] font-semibold" style={{ color: "var(--text-muted)" }}>
                    {frame.activeRangeSize}/{n} active · {100 - rangePct}% eliminated
                  </span>
                </div>
                <ProgressBar
                  value={rangePct}
                  tone={frame.phase === "found" ? "emerald" : "sky"}
                  height="md"
                />
              </div>

              {/* Pointer Badges */}
              <div className="flex flex-wrap items-center gap-2 lg:justify-end" aria-label="Pointer legend">
                <StatusBadge tone="blue" dot className="font-mono-num px-3 py-1 text-xs">
                  LOW = {frame.low}
                </StatusBadge>
                <StatusBadge tone="amber" dot className="font-mono-num px-3 py-1 text-xs">
                  MID = {frame.mid !== null ? frame.mid : "—"}
                </StatusBadge>
                <StatusBadge tone="purple" dot className="font-mono-num px-3 py-1 text-xs">
                  HIGH = {frame.high}
                </StatusBadge>
              </div>
            </div>

            {/* Animated Array Visualization Stage */}
            <div
              className="mt-6 overflow-x-auto rounded-2xl border px-3 py-6"
              style={{
                backgroundColor: "var(--surface-muted)",
                borderColor: "var(--border)",
              }}
              role="group"
              aria-label="Animated binary search array"
            >
              <ol className="flex min-w-max items-end justify-center gap-2.5 px-3">
                {timeline.array.map((value, idx) => {
                  const isLow = idx === frame.low && frame.activeRangeSize > 0;
                  const isHigh = idx === frame.high && frame.activeRangeSize > 0;
                  const isMid = idx === frame.mid;
                  const isFound = frame.foundIndex === idx;
                  const isEliminated = eliminatedSet.has(idx);
                  const isNewlyEliminated = newlyEliminatedSet.has(idx);

                  let borderColor = "var(--border-strong)";
                  let backgroundColor = "var(--surface)";
                  let textColor = "var(--text)";
                  let boxShadow = "var(--shadow-sm)";
                  let borderWidth = "1.5px";
                  let borderStyle: "solid" | "dashed" = "solid";

                  if (isFound) {
                    backgroundColor = "var(--found-bg)";
                    borderColor = "var(--found-border)";
                    textColor = "var(--found-text)";
                    borderWidth = "2.5px";
                    boxShadow = "0 0 24px -4px rgba(16, 185, 129, 0.55)";
                  } else if (isMid) {
                    backgroundColor = "var(--mid-bg)";
                    borderColor = "var(--mid-border)";
                    textColor = "var(--mid-text)";
                    borderWidth = "2.5px";
                    boxShadow = "0 0 24px -4px rgba(245, 158, 11, 0.55)";
                  } else if (isEliminated) {
                    backgroundColor = "var(--elim-bg)";
                    borderColor = "var(--elim-border)";
                    textColor = "var(--elim-text)";
                    borderStyle = "dashed";
                    boxShadow = "none";
                  } else if (isLow && isHigh) {
                    backgroundColor = "var(--brand-soft)";
                    borderColor = "var(--low-border)";
                    textColor = "var(--text)";
                    borderWidth = "2px";
                  } else if (isLow) {
                    backgroundColor = "var(--low-bg)";
                    borderColor = "var(--low-border)";
                    textColor = "var(--low-text)";
                    borderWidth = "2px";
                  } else if (isHigh) {
                    backgroundColor = "var(--high-bg)";
                    borderColor = "var(--high-border)";
                    textColor = "var(--high-text)";
                    borderWidth = "2px";
                  }

                  return (
                    <li key={idx} className="flex w-14 flex-col items-center sm:w-16">
                      {/* Animated Pointer Pill Stack Above Cell */}
                      <div className="mb-2 flex min-h-[3rem] flex-col items-center justify-end gap-1">
                        <AnimatePresence mode="popLayout">
                          {isMid && (
                            <motion.span
                              key="mid-badge"
                              initial={{ opacity: 0, y: -8, scale: 0.75 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{ opacity: 0, y: -6, scale: 0.75 }}
                              transition={{ type: "spring", stiffness: 450, damping: 24 }}
                              className="rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white shadow-sm"
                              style={{ backgroundColor: isFound ? "var(--found-badge)" : "var(--mid-badge)" }}
                            >
                              {isFound ? "FOUND" : "MID"}
                            </motion.span>
                          )}
                        </AnimatePresence>
                        <div className="flex items-center gap-1">
                          {isLow && (
                            <motion.span
                              layoutId="viz-low-pointer"
                              transition={{ type: "spring", stiffness: 380, damping: 28 }}
                              className="rounded-md px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white"
                              style={{ backgroundColor: "var(--low-badge)" }}
                            >
                              LOW
                            </motion.span>
                          )}
                          {isHigh && (
                            <motion.span
                              layoutId="viz-high-pointer"
                              transition={{ type: "spring", stiffness: 380, damping: 28 }}
                              className="rounded-md px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white"
                              style={{ backgroundColor: "var(--high-badge)" }}
                            >
                              HIGH
                            </motion.span>
                          )}
                        </div>
                      </div>

                      {/* Animated Element Box */}
                      <motion.div
                        layout
                        animate={{
                          scale: isFound
                            ? [1, 1.12, 1.06]
                            : isMid
                              ? [1, 1.1, 1.05]
                              : isNewlyEliminated
                                ? [1, 0.88, 0.9]
                                : isEliminated
                                  ? 0.9
                                  : 1,
                          opacity: isEliminated ? 0.42 : 1,
                          y: isFound || isMid ? -4 : 0,
                        }}
                        transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                        className="font-mono-num relative flex h-14 w-14 items-center justify-center rounded-2xl text-base font-extrabold sm:h-15 sm:w-15 sm:text-lg"
                        style={{
                          backgroundColor,
                          borderColor,
                          borderWidth,
                          borderStyle,
                          color: textColor,
                          boxShadow,
                        }}
                        aria-label={`Index ${idx}, value ${value}${isLow ? ", low" : ""}${isMid ? ", mid" : ""}${isHigh ? ", high" : ""}${isFound ? ", found target" : ""}${isEliminated ? ", eliminated" : ""}`}
                      >
                        {value}
                        {isEliminated && (
                          <span
                            className="pointer-events-none absolute inset-x-2 top-1/2 h-[1.5px] -translate-y-1/2 -rotate-12 opacity-40"
                            style={{ backgroundColor: "var(--elim-text)" }}
                            aria-hidden="true"
                          />
                        )}
                      </motion.div>

                      {/* Zero-based Index */}
                      <span
                        className="font-mono-num mt-2 text-xs font-semibold"
                        style={{ color: isEliminated ? "var(--elim-text)" : "var(--text-muted)" }}
                      >
                        {idx}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>

            {/* Animated Comparison Spotlight */}
            <AnimatePresence mode="wait">
              {frame.midValue !== null && frame.comparison && (
                <motion.div
                  key={`cmp-${frame.frameIndex}`}
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ duration: 0.22 }}
                  className="mt-4 flex flex-wrap items-center justify-center gap-3 rounded-2xl border px-4 py-3.5"
                  style={{
                    backgroundColor: frame.comparison === "==" ? "var(--success-bg)" : "var(--warn-bg)",
                    borderColor: frame.comparison === "==" ? "var(--success-border)" : "var(--warn-border)",
                    color: frame.comparison === "==" ? "var(--success-text)" : "var(--warn-text)",
                  }}
                >
                  <span
                    className="font-mono-num rounded-xl border px-3 py-1 text-sm font-bold"
                    style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
                  >
                    a[{frame.mid ?? frame.prevMid}] = {frame.midValue}
                  </span>
                  <span
                    className="font-mono-num flex h-8 w-8 items-center justify-center rounded-full text-base font-black text-white"
                    style={{
                      backgroundColor: frame.comparison === "==" ? "var(--found-badge)" : "var(--mid-badge)",
                    }}
                    aria-label={`comparison ${frame.comparison}`}
                  >
                    {frame.comparison}
                  </span>
                  <span
                    className="font-mono-num rounded-xl border px-3 py-1 text-sm font-bold"
                    style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
                  >
                    target = {timeline.target}
                  </span>
                  <span className="text-xs font-bold sm:text-sm">
                    {frame.comparison === "=="
                      ? "Match found — search succeeds!"
                      : frame.comparison === "<"
                        ? "Target is larger → shift LOW right"
                        : "Target is smaller → shift HIGH left"}
                  </span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Live Explanation & Formula Card */}
            <motion.div
              key={`exp-${frame.frameIndex}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="mt-4 rounded-2xl border p-4"
              style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
              aria-live="polite"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold sm:text-base" style={{ color: "var(--text)" }}>
                  {frame.headline}
                </h3>
                <code
                  className="font-mono-num rounded-lg border px-2.5 py-1 text-xs font-semibold"
                  style={{
                    backgroundColor: "var(--brand-soft)",
                    borderColor: "var(--brand-border)",
                    color: "var(--brand-text)",
                  }}
                >
                  {frame.formula}
                </code>
              </div>
              <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                {frame.explanation}
              </p>
            </motion.div>

            {/* Interactive Step Timeline + Playback Controls */}
            <div
              className="mt-5 rounded-2xl border p-4"
              style={{ backgroundColor: "var(--surface-muted)", borderColor: "var(--border)" }}
            >
              {/* Timeline Progress & Clickable Step Nodes */}
              <div className="mb-4">
                <div className="mb-2 flex items-center justify-between text-xs font-semibold">
                  <span style={{ color: "var(--text-secondary)" }}>Step Timeline</span>
                  <span className="font-mono-num" style={{ color: "var(--text-muted)" }}>
                    Step {frameIdx + 1} of {timeline.frames.length} ({stepPct}%)
                  </span>
                </div>
                <ProgressBar value={stepPct} tone="brand" height="sm" />
                <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1">
                  {timeline.frames.map((f, idx) => {
                    const isCurrent = idx === frameIdx;
                    const isPast = idx < frameIdx;
                    const shortLabel =
                      f.phase === "initial"
                        ? "Start"
                        : f.phase === "compare"
                          ? `I${f.iteration} Mid`
                          : f.phase === "update"
                            ? `I${f.iteration} Cut`
                            : f.phase === "found"
                              ? "Found"
                              : "End";
                    return (
                      <button
                        key={f.frameIndex}
                        type="button"
                        onClick={() => {
                          setPlaying(false);
                          setFrameIdx(idx);
                        }}
                        aria-current={isCurrent ? "step" : undefined}
                        className="font-mono-num shrink-0 cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-all"
                        style={
                          isCurrent
                            ? {
                                backgroundImage: "var(--brand-gradient)",
                                borderColor: "transparent",
                                color: "#ffffff",
                                boxShadow: "var(--brand-glow)",
                              }
                            : isPast
                              ? {
                                  backgroundColor: "var(--brand-soft)",
                                  borderColor: "var(--brand-border)",
                                  color: "var(--brand-text)",
                                }
                              : {
                                  backgroundColor: "var(--surface)",
                                  borderColor: "var(--border)",
                                  color: "var(--text-muted)",
                                }
                        }
                      >
                        {shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Control Bar: Play/Pause, Prev, Next, Reset + Speed */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3.5" style={{ borderColor: "var(--border)" }}>
                <div className="flex flex-wrap items-center gap-2">
                  <GradientButton
                    variant="primary"
                    size="sm"
                    onClick={handlePlayPause}
                    leftIcon={
                      playing ? (
                        <Pause className="h-3.5 w-3.5" />
                      ) : isAtEnd ? (
                        <RotateCcw className="h-3.5 w-3.5" />
                      ) : (
                        <Play className="h-3.5 w-3.5" />
                      )
                    }
                  >
                    {playing ? "Pause" : isAtEnd ? "Replay" : "Play"}
                  </GradientButton>

                  <GradientButton
                    variant="secondary"
                    size="sm"
                    disabled={frameIdx === 0}
                    onClick={handlePrev}
                    leftIcon={<ChevronLeft className="h-4 w-4" />}
                  >
                    Previous
                  </GradientButton>

                  <GradientButton
                    variant="secondary"
                    size="sm"
                    disabled={isAtEnd}
                    onClick={handleNext}
                    rightIcon={<ChevronRight className="h-4 w-4" />}
                  >
                    Next Step
                  </GradientButton>

                  <GradientButton
                    variant="ghost"
                    size="sm"
                    disabled={frameIdx === 0 && !playing}
                    onClick={handleReset}
                    leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                  >
                    Reset
                  </GradientButton>
                </div>

                {/* Speed Selector */}
                <div className="flex items-center gap-1.5" role="group" aria-label="Playback speed">
                  <span className="text-xs font-semibold" style={{ color: "var(--text-muted)" }}>
                    Speed
                  </span>
                  {SPEED_OPTIONS.map((opt) => {
                    const active = speedMs === opt.ms;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => setSpeedMs(opt.ms)}
                        aria-pressed={active}
                        className="font-mono-num cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-bold transition-all"
                        style={
                          active
                            ? {
                                backgroundImage: "var(--brand-gradient)",
                                borderColor: "transparent",
                                color: "#ffffff",
                              }
                            : {
                                backgroundColor: "var(--surface)",
                                borderColor: "var(--border)",
                                color: "var(--text-secondary)",
                              }
                        }
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </GlassCard>

          {/* Live Trace Table */}
          <GlassCard as="section" aria-labelledby="viz-trace-heading" className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3
                  id="viz-trace-heading"
                  className="text-xs font-bold uppercase tracking-wider"
                  style={{ color: "var(--brand-text)" }}
                >
                  Synchronized Trace Log
                </h3>
                <p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
                  Populates row by row as you advance through each iteration.
                </p>
              </div>
              {onTryInPractice && (
                <GradientButton
                  variant="secondary"
                  size="xs"
                  rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                  onClick={() => onTryInPractice(problem)}
                >
                  Practice This Problem
                </GradientButton>
              )}
            </div>

            {frame.completedIterations === 0 ? (
              <p className="mt-3 text-sm" style={{ color: "var(--text-muted)" }}>
                Press <strong>Play</strong> or <strong>Next Step</strong> to inspect Iteration 1 and watch the trace populate live.
              </p>
            ) : (
              <div className="mt-3 overflow-x-auto">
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
                    {timeline.trace.steps.slice(0, frame.completedIterations).map((s) => {
                      const isCurrent = s.iter === frame.iteration;
                      return (
                        <tr
                          key={s.iter}
                          className="border-b last:border-0 transition-colors"
                          style={{
                            borderColor: "var(--border)",
                            backgroundColor: isCurrent ? "var(--brand-soft)" : "transparent",
                          }}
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
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </GlassCard>
        </>
      )}
    </div>
  );
}
