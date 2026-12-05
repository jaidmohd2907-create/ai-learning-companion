import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  Lightbulb,
  Play,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Target,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  createPracticeSession,
  requestPracticeHint,
  revealPracticeSolution,
  submitPracticeStep,
  type PracticeSession,
  type StepDecision,
} from "../engine/practiceEngine";
import type { CompletedSession } from "../engine/progressStore";
import {
  generateBinarySearchProblem,
  PROBLEM_BANK,
  type PracticeProblem,
  type ProblemDifficulty,
  type TargetPresence,
} from "../shared/problems";
import { SolutionTable } from "./SolutionTable";
import { DIFFICULTY_META, type DisplayDifficulty } from "./ui/difficulty";
import { GlassCard } from "./ui/GlassCard";
import { GradientButton } from "./ui/GradientButton";
import { Modal } from "./ui/Modal";
import { ProgressBar } from "./ui/ProgressBar";
import { StatusBadge } from "./ui/StatusBadge";

interface Props {
  problem: PracticeProblem;
  onChangeProblem: (problem: PracticeProblem) => void;
  onSessionComplete: (session: Omit<CompletedSession, "id" | "completedAt">) => void;
  onOpenVisualizer: (problem: PracticeProblem) => void;
  onOpenTutor: (problem: PracticeProblem) => void;
  solvedIds: Set<string>;
}

const DECISION_OPTIONS: {
  value: StepDecision;
  title: string;
  formula: string;
  subtitle: string;
  Icon: typeof CheckCircle2;
}[] = [
  {
    value: "found",
    title: "Target Found",
    formula: "a[mid] == target",
    subtitle: "Exact match — stop search",
    Icon: CheckCircle2,
  },
  {
    value: "go_right",
    title: "Search Right Half",
    formula: "a[mid] < target",
    subtitle: "Discard left → low = mid + 1",
    Icon: ArrowRight,
  },
  {
    value: "go_left",
    title: "Search Left Half",
    formula: "a[mid] > target",
    subtitle: "Discard right → high = mid - 1",
    Icon: ArrowLeft,
  },
];

const DIFFICULTY_FILTERS: { id: "all" | ProblemDifficulty; label: "All" | DisplayDifficulty }[] = [
  { id: "all", label: "All" },
  { id: "intro", label: "Beginner" },
  { id: "standard", label: "Intermediate" },
  { id: "challenge", label: "Advanced" },
];

export function PracticeMode({
  problem,
  onChangeProblem,
  onSessionComplete,
  onOpenVisualizer,
  onOpenTutor,
  solvedIds,
}: Props) {
  const [session, setSession] = useState<PracticeSession>(() => createPracticeSession(problem));
  const [lowInput, setLowInput] = useState("");
  const [highInput, setHighInput] = useState("");
  const [midInput, setMidInput] = useState("");
  const [decision, setDecision] = useState<StepDecision>("go_right");
  const [activeHint, setActiveHint] = useState<string | null>(null);
  const [filterDiff, setFilterDiff] = useState<"all" | ProblemDifficulty>("all");
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [genLength, setGenLength] = useState(9);
  const [genMode, setGenMode] = useState<TargetPresence>("present");
  const [allowNegatives, setAllowNegatives] = useState(false);
  const loggedRef = useRef(false);

  useEffect(() => {
    setSession(createPracticeSession(problem));
    setLowInput("");
    setHighInput("");
    setMidInput("");
    setDecision("go_right");
    setActiveHint(null);
    loggedRef.current = false;
  }, [problem]);

  useEffect(() => {
    if (session.status === "complete" && session.label && !loggedRef.current) {
      loggedRef.current = true;
      onSessionComplete({
        mode: "practice",
        problemId: session.problem.id,
        problemTitle: session.problem.title,
        arrayLength: session.problem.array.length,
        target: session.problem.target,
        solvedCorrectly: !session.solutionRevealed,
        hintsUsed: session.hintsUsed,
        turnsOrAttempts: Math.max(1, session.attempts),
        label: session.label,
        misconceptions: session.observedMisconceptions,
      });
    }
  }, [session, onSessionComplete]);

  useEffect(() => {
    if (session.awaitingTermination) {
      setDecision("not_found");
    }
  }, [session.awaitingTermination]);

  const filteredChallenges = useMemo(
    () =>
      filterDiff === "all"
        ? PROBLEM_BANK
        : PROBLEM_BANK.filter((p) => p.difficulty === filterDiff),
    [filterDiff],
  );

  const presetSolvedCount = useMemo(
    () => PROBLEM_BANK.filter((p) => solvedIds.has(p.id)).length,
    [solvedIds],
  );

  const handleSubmitStep = (e: React.FormEvent) => {
    e.preventDefault();
    if (session.status === "complete") return;

    const parsedLow = lowInput.trim() === "" ? Number.NaN : Number(lowInput);
    const parsedHigh = highInput.trim() === "" ? Number.NaN : Number(highInput);
    const parsedMid = session.awaitingTermination
      ? null
      : midInput.trim() === ""
        ? Number.NaN
        : Number(midInput);

    const next = submitPracticeStep(session, {
      low: parsedLow,
      high: parsedHigh,
      mid: parsedMid,
      decision,
    });

    setSession(next);
    if (next.lastFeedback?.ok) {
      setLowInput("");
      setHighInput("");
      setMidInput("");
      setDecision(next.awaitingTermination ? "not_found" : "go_right");
      setActiveHint(null);
    }
  };

  const handleHint = () => {
    const res = requestPracticeHint(session);
    setSession(res.session);
    setActiveHint(res.hint);
  };

  const handleReveal = () => {
    setSession((prev) => revealPracticeSolution(prev));
    setActiveHint(null);
  };

  const handleRestart = () => {
    setSession(createPracticeSession(problem));
    setLowInput("");
    setHighInput("");
    setMidInput("");
    setDecision("go_right");
    setActiveHint(null);
    loggedRef.current = false;
  };

  const handleGenerate = () => {
    const fresh = generateBinarySearchProblem({
      length: genLength,
      targetMode: genMode,
      allowNegatives,
    });
    onChangeProblem(fresh);
    setGeneratorOpen(false);
  };

  const previewLow = lowInput.trim() !== "" && Number.isInteger(Number(lowInput)) ? Number(lowInput) : null;
  const previewHigh = highInput.trim() !== "" && Number.isInteger(Number(highInput)) ? Number(highInput) : null;
  const previewMid =
    !session.awaitingTermination && midInput.trim() !== "" && Number.isInteger(Number(midInput))
      ? Number(midInput)
      : null;

  const isComplete = session.status === "complete";
  const currentIterNumber = session.stepIndex + 1;
  const inspectedMids = new Set(session.completedSteps.map((s) => s.mid));
  const totalRequiredSteps = session.trace.steps.length + (session.trace.found ? 0 : 1);
  const doneSteps = isComplete ? totalRequiredSteps : session.completedSteps.length;
  const stepProgressPct = totalRequiredSteps > 0 ? Math.round((doneSteps / totalRequiredSteps) * 100) : 0;
  const activeDiff = DIFFICULTY_META[problem.difficulty];

  return (
    <div className="flex flex-col gap-5">
      {/* ======================== CHALLENGE CARDS GALLERY ======================== */}
      <GlassCard as="section" aria-labelledby="challenges-gallery-heading" className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="challenges-gallery-heading" className="text-base font-extrabold sm:text-lg">
                Binary Search Challenges
              </h2>
              <StatusBadge tone="emerald" className="font-mono-num">
                {presetSolvedCount}/{PROBLEM_BANK.length} Completed
              </StatusBadge>
            </div>
            <p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
              Pick a curated challenge or generate a custom sorted array to test your mechanics.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <GradientButton
              variant="secondary"
              size="xs"
              leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" />}
              onClick={() => setGeneratorOpen(true)}
            >
              Custom Array
            </GradientButton>
            <GradientButton
              variant="primary"
              size="xs"
              leftIcon={<Shuffle className="h-3.5 w-3.5" />}
              onClick={() =>
                onChangeProblem(
                  generateBinarySearchProblem({
                    length: genLength,
                    targetMode: "random",
                    allowNegatives,
                  }),
                )
              }
            >
              Random Challenge
            </GradientButton>
          </div>
        </div>

        {/* Difficulty Filter Bar */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter challenges by difficulty">
          {DIFFICULTY_FILTERS.map((f) => {
            const active = filterDiff === f.id;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFilterDiff(f.id)}
                className="cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all"
                style={
                  active
                    ? {
                        backgroundImage: "var(--brand-gradient)",
                        borderColor: "transparent",
                        color: "#ffffff",
                      }
                    : {
                        backgroundColor: "var(--surface-muted)",
                        borderColor: "var(--border)",
                        color: "var(--text-secondary)",
                      }
                }
              >
                {f.label}
              </button>
            );
          })}
        </div>

        {/* Responsive Challenge Cards Grid */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredChallenges.map((item) => {
            const isActive = item.id === problem.id;
            const isSolved = solvedIds.has(item.id);
            const meta = DIFFICULTY_META[item.difficulty];
            return (
              <motion.button
                key={item.id}
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.985 }}
                transition={{ duration: 0.14 }}
                onClick={() => onChangeProblem(item)}
                className="flex cursor-pointer flex-col justify-between rounded-2xl border p-3.5 text-left transition-all"
                style={
                  isActive
                    ? {
                        backgroundColor: "var(--brand-soft)",
                        borderColor: "var(--brand)",
                        boxShadow: "var(--brand-glow)",
                      }
                    : {
                        backgroundColor: "var(--surface-muted)",
                        borderColor: "var(--border)",
                      }
                }
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
                    {isSolved ? (
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                        style={{
                          backgroundColor: "var(--found-bg)",
                          color: "var(--found-text)",
                        }}
                      >
                        <Check className="h-3 w-3" aria-hidden="true" />
                        Solved
                      </span>
                    ) : (
                      <span className="font-mono-num text-[11px]" style={{ color: "var(--text-muted)" }}>
                        n={item.array.length}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-2.5 text-sm font-bold leading-snug" style={{ color: "var(--text)" }}>
                    {item.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
                    {item.description}
                  </p>
                </div>

                <div
                  className="mt-3 flex items-center justify-between border-t pt-2.5 text-[11px] font-semibold"
                  style={{ borderColor: "var(--border)" }}
                >
                  <span className="font-mono-num" style={{ color: "var(--found-text)" }}>
                    Target: {item.target}
                  </span>
                  <span style={{ color: isActive ? "var(--brand-text)" : "var(--text-muted)" }}>
                    {isActive ? "Active →" : "Select"}
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </GlassCard>

      {/* ======================== INTERACTIVE PRACTICE STAGE ======================== */}
      <GlassCard elevated as="section" aria-labelledby="practice-stage-heading" className="p-5 sm:p-6">
        {/* Top Bar: Active Challenge Info + Step Progress */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="practice-stage-heading" className="text-lg font-extrabold sm:text-xl">
                {problem.title}
              </h2>
              <StatusBadge tone={activeDiff.tone}>{activeDiff.label}</StatusBadge>
              <StatusBadge
                tone={isComplete ? "emerald" : "purple"}
                dot
              >
                {isComplete
                  ? "Completed"
                  : session.awaitingTermination
                    ? "Verify Termination"
                    : `Iteration ${currentIterNumber}`}
              </StatusBadge>
            </div>
            <p className="mt-1 text-xs sm:text-sm" style={{ color: "var(--text-muted)" }}>
              Click any array cell to set <strong style={{ color: "var(--mid-text)" }}>Mid</strong>, enter{" "}
              <strong style={{ color: "var(--low-text)" }}>Low</strong> and{" "}
              <strong style={{ color: "var(--high-text)" }}>High</strong>, then pick the comparison decision.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              tone="emerald"
              icon={<Target className="h-3 w-3" />}
              className="font-mono-num px-3 py-1 text-xs"
            >
              Target = {problem.target}
            </StatusBadge>
            <StatusBadge
              tone={session.hintsUsed > 0 ? "amber" : "slate"}
              icon={<Lightbulb className="h-3 w-3" />}
              className="font-mono-num px-3 py-1 text-xs"
            >
              Hints {session.hintsUsed}/{session.maxHints}
            </StatusBadge>
          </div>
        </div>

        {/* Challenge Step Progress Bar */}
        <div className="mt-4">
          <ProgressBar
            value={stepProgressPct}
            tone={isComplete ? "emerald" : "brand"}
            height="md"
            label={`Challenge Progress (${doneSteps} of ${totalRequiredSteps} steps verified)`}
            showValue
          />
        </div>

        {/* Interactive Clickable Array Stage */}
        <div
          className="mt-5 overflow-x-auto rounded-2xl border px-3 py-5"
          style={{ backgroundColor: "var(--surface-muted)", borderColor: "var(--border)" }}
          role="group"
          aria-label="Practice array with zero-based indices"
        >
          <ol className="flex min-w-max items-end justify-center gap-2 px-2">
            {problem.array.map((value, idx) => {
              const isEliminated =
                session.completedSteps.length > 0 &&
                !isComplete &&
                (idx < session.knownLow || idx > session.knownHigh);
              const isDraftLow = !isComplete && previewLow === idx;
              const isDraftHigh = !isComplete && previewHigh === idx;
              const isDraftMid = !isComplete && previewMid === idx;
              const isFoundCell = isComplete && session.trace.found && session.trace.index === idx;
              const wasChecked = inspectedMids.has(idx);

              let cellStyle: React.CSSProperties = {
                backgroundColor: "var(--surface)",
                borderColor: "var(--border-strong)",
                color: "var(--text)",
              };
              if (isFoundCell) {
                cellStyle = {
                  backgroundColor: "var(--found-bg)",
                  borderColor: "var(--found-border)",
                  color: "var(--found-text)",
                  borderWidth: "2.5px",
                  boxShadow: "0 0 20px -4px rgba(16, 185, 129, 0.5)",
                };
              } else if (isDraftMid) {
                cellStyle = {
                  backgroundColor: "var(--mid-bg)",
                  borderColor: "var(--mid-border)",
                  color: "var(--mid-text)",
                  borderWidth: "2.5px",
                };
              } else if (isEliminated) {
                cellStyle = {
                  backgroundColor: "var(--elim-bg)",
                  borderColor: "var(--elim-border)",
                  color: "var(--elim-text)",
                  borderStyle: "dashed",
                  opacity: 0.42,
                };
              } else if (isDraftLow) {
                cellStyle = {
                  backgroundColor: "var(--low-bg)",
                  borderColor: "var(--low-border)",
                  color: "var(--low-text)",
                  borderWidth: "2px",
                };
              } else if (isDraftHigh) {
                cellStyle = {
                  backgroundColor: "var(--high-bg)",
                  borderColor: "var(--high-border)",
                  color: "var(--high-text)",
                  borderWidth: "2px",
                };
              } else if (wasChecked) {
                cellStyle = {
                  backgroundColor: "var(--brand-soft)",
                  borderColor: "var(--brand-border)",
                  color: "var(--brand-text)",
                };
              }

              return (
                <li key={idx} className="flex w-13 flex-col items-center sm:w-15">
                  <div className="mb-1.5 flex min-h-[1.6rem] items-end justify-center gap-0.5">
                    {isDraftLow && (
                      <span
                        className="rounded px-1.5 py-0.5 text-[10px] font-extrabold text-white"
                        style={{ backgroundColor: "var(--low-badge)" }}
                      >
                        L
                      </span>
                    )}
                    {isDraftMid && (
                      <span
                        className="rounded px-1.5 py-0.5 text-[10px] font-extrabold text-white"
                        style={{ backgroundColor: "var(--mid-badge)" }}
                      >
                        M
                      </span>
                    )}
                    {isDraftHigh && (
                      <span
                        className="rounded px-1.5 py-0.5 text-[10px] font-extrabold text-white"
                        style={{ backgroundColor: "var(--high-badge)" }}
                      >
                        H
                      </span>
                    )}
                    {isFoundCell && (
                      <span
                        className="rounded px-1.5 py-0.5 text-[10px] font-extrabold text-white"
                        style={{ backgroundColor: "var(--found-badge)" }}
                      >
                        ✓
                      </span>
                    )}
                  </div>
                  <motion.button
                    type="button"
                    whileHover={isComplete || session.awaitingTermination ? undefined : { y: -3, scale: 1.05 }}
                    whileTap={isComplete || session.awaitingTermination ? undefined : { scale: 0.96 }}
                    disabled={isComplete || session.awaitingTermination}
                    onClick={() => setMidInput(String(idx))}
                    title={
                      isComplete || session.awaitingTermination
                        ? `index ${idx}, value ${value}`
                        : `Click to select Mid = ${idx} (value ${value})`
                    }
                    className="font-mono-num flex h-12 w-12 cursor-pointer items-center justify-center rounded-xl border text-base font-extrabold transition-colors disabled:cursor-default sm:h-14 sm:w-14"
                    style={cellStyle}
                    aria-label={`Index ${idx}, value ${value}`}
                  >
                    {value}
                  </motion.button>
                  <span className="font-mono-num mt-1.5 text-xs font-semibold" style={{ color: "var(--text-muted)" }}>
                    {idx}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>

        {/* Step Input & Interactive Answer Selection Form */}
        {!isComplete && (
          <form onSubmit={handleSubmitStep} className="mt-5 space-y-5">
            <div
              className="rounded-2xl border p-4 sm:p-5"
              style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
            >
              <div className="grid gap-4 sm:grid-cols-3">
                {/* Low input */}
                <div>
                  <label
                    htmlFor="practice-low"
                    className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider"
                    style={{ color: "var(--low-text)" }}
                  >
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--low-badge)" }} />
                    Low Index
                  </label>
                  <input
                    id="practice-low"
                    type="number"
                    inputMode="numeric"
                    value={lowInput}
                    onChange={(e) => setLowInput(e.target.value)}
                    placeholder="e.g. 0"
                    className="edu-input font-mono-num mt-1.5 w-full px-3.5 py-2.5 text-sm font-bold"
                    aria-invalid={Boolean(session.lastFeedback?.fieldErrors.low)}
                  />
                  {session.lastFeedback?.fieldErrors.low && (
                    <p className="mt-1.5 text-xs font-medium" style={{ color: "var(--danger-chip)" }}>
                      {session.lastFeedback.fieldErrors.low}
                    </p>
                  )}
                </div>

                {/* High input */}
                <div>
                  <label
                    htmlFor="practice-high"
                    className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider"
                    style={{ color: "var(--high-text)" }}
                  >
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--high-badge)" }} />
                    High Index
                  </label>
                  <input
                    id="practice-high"
                    type="number"
                    inputMode="numeric"
                    value={highInput}
                    onChange={(e) => setHighInput(e.target.value)}
                    placeholder={`e.g. ${problem.array.length - 1}`}
                    className="edu-input font-mono-num mt-1.5 w-full px-3.5 py-2.5 text-sm font-bold"
                    aria-invalid={Boolean(session.lastFeedback?.fieldErrors.high)}
                  />
                  {session.lastFeedback?.fieldErrors.high && (
                    <p className="mt-1.5 text-xs font-medium" style={{ color: "var(--danger-chip)" }}>
                      {session.lastFeedback.fieldErrors.high}
                    </p>
                  )}
                </div>

                {/* Mid input */}
                {!session.awaitingTermination && (
                  <div>
                    <label
                      htmlFor="practice-mid"
                      className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider"
                      style={{ color: "var(--mid-text)" }}
                    >
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--mid-badge)" }} />
                      Mid Index
                    </label>
                    <input
                      id="practice-mid"
                      type="number"
                      inputMode="numeric"
                      value={midInput}
                      onChange={(e) => setMidInput(e.target.value)}
                      placeholder="floor((low+high)/2)"
                      className="edu-input font-mono-num mt-1.5 w-full px-3.5 py-2.5 text-sm font-bold"
                      aria-invalid={Boolean(session.lastFeedback?.fieldErrors.mid)}
                    />
                    {session.lastFeedback?.fieldErrors.mid && (
                      <p className="mt-1.5 text-xs font-medium" style={{ color: "var(--danger-chip)" }}>
                        {session.lastFeedback.fieldErrors.mid}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Interactive Answer Selection Cards */}
              <fieldset className="mt-5">
                <legend
                  className="text-xs font-bold uppercase tracking-wider"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {session.awaitingTermination ? "Confirm Loop Termination" : "Select Comparison Outcome"}
                </legend>

                {session.awaitingTermination ? (
                  <label
                    className="mt-2.5 flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 transition-all"
                    style={{
                      backgroundColor: decision === "not_found" ? "var(--brand-soft)" : "var(--surface-muted)",
                      borderColor: decision === "not_found" ? "var(--brand)" : "var(--border)",
                    }}
                  >
                    <input
                      type="radio"
                      name="practice-decision"
                      checked={decision === "not_found"}
                      onChange={() => setDecision("not_found")}
                      className="accent-violet-600"
                    />
                    <XCircle className="h-5 w-5 shrink-0" style={{ color: "var(--warn-chip)" }} aria-hidden="true" />
                    <div>
                      <span className="block text-sm font-bold">
                        Target Not Present (low &gt; high)
                      </span>
                      <span className="block text-xs" style={{ color: "var(--text-muted)" }}>
                        The pointers crossed — the remaining search range is empty, so Binary Search stops.
                      </span>
                    </div>
                  </label>
                ) : (
                  <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
                    {DECISION_OPTIONS.map(({ value, title, formula, subtitle, Icon }) => {
                      const selected = decision === value;
                      return (
                        <motion.label
                          key={value}
                          whileHover={{ y: -1 }}
                          whileTap={{ scale: 0.985 }}
                          className="flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition-all"
                          style={{
                            backgroundColor: selected ? "var(--brand-soft)" : "var(--surface-muted)",
                            borderColor: selected ? "var(--brand)" : "var(--border)",
                            boxShadow: selected ? "0 0 0 1px var(--brand)" : "none",
                          }}
                        >
                          <input
                            type="radio"
                            name="practice-decision"
                            value={value}
                            checked={selected}
                            onChange={() => setDecision(value)}
                            className="mt-1 accent-violet-600"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <Icon
                                className="h-3.5 w-3.5 shrink-0"
                                style={{ color: selected ? "var(--brand-text)" : "var(--text-muted)" }}
                                aria-hidden="true"
                              />
                              <span className="text-xs font-bold sm:text-sm" style={{ color: "var(--text)" }}>
                                {title}
                              </span>
                            </div>
                            <code
                              className="font-mono-num mt-1 inline-block text-[11px] font-semibold"
                              style={{ color: "var(--brand-text)" }}
                            >
                              {formula}
                            </code>
                            <span className="mt-0.5 block text-[11px]" style={{ color: "var(--text-muted)" }}>
                              {subtitle}
                            </span>
                          </div>
                        </motion.label>
                      );
                    })}
                  </div>
                )}

                {session.lastFeedback?.fieldErrors.decision && (
                  <p className="mt-2 text-xs font-medium" style={{ color: "var(--danger-chip)" }}>
                    {session.lastFeedback.fieldErrors.decision}
                  </p>
                )}
              </fieldset>

              {/* Controls */}
              <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t pt-4" style={{ borderColor: "var(--border)" }}>
                <GradientButton
                  type="submit"
                  variant="primary"
                  size="sm"
                  leftIcon={<CheckCircle2 className="h-4 w-4" />}
                >
                  {session.awaitingTermination ? "Verify Termination" : `Submit Iteration ${currentIterNumber}`}
                </GradientButton>

                <GradientButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={session.hintsUsed >= session.maxHints}
                  onClick={handleHint}
                  leftIcon={<Lightbulb className="h-4 w-4" style={{ color: "var(--mid-border)" }} />}
                >
                  Hint ({session.maxHints - session.hintsUsed} left)
                </GradientButton>

                <GradientButton
                  type="button"
                  variant="emerald"
                  size="sm"
                  onClick={handleReveal}
                  leftIcon={<Eye className="h-4 w-4" />}
                >
                  Reveal Solution
                </GradientButton>

                <GradientButton
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleRestart}
                  leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                >
                  Reset
                </GradientButton>
              </div>
            </div>
          </form>
        )}

        {/* Animated Non-Spoiling Hint Banner */}
        <AnimatePresence>
          {activeHint && !isComplete && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              role="status"
              aria-live="polite"
              className="mt-4 flex items-start gap-3 rounded-2xl border p-4 text-sm"
              style={{
                backgroundColor: "var(--warn-bg)",
                borderColor: "var(--warn-border)",
                color: "var(--warn-text)",
              }}
            >
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <span className="font-bold">Hint {session.hintsUsed}: </span>
                <span>{activeHint}</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Animated Step Feedback Banner */}
        <AnimatePresence mode="wait">
          {session.lastFeedback && (
            <motion.div
              key={`${session.attempts}-${session.lastFeedback.headline}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              role="status"
              aria-live="polite"
              className="mt-4 flex items-start gap-3 rounded-2xl border p-4"
              style={
                session.lastFeedback.ok
                  ? {
                      backgroundColor: "var(--success-bg)",
                      borderColor: "var(--success-border)",
                      color: "var(--success-text)",
                    }
                  : {
                      backgroundColor: "var(--danger-bg)",
                      borderColor: "var(--danger-border)",
                      color: "var(--danger-text)",
                    }
              }
            >
              {session.lastFeedback.ok ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              )}
              <div>
                <p className="text-sm font-bold">{session.lastFeedback.headline}</p>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-xs leading-relaxed sm:text-sm">
                  {session.lastFeedback.details.map((d, i) => (
                    <li key={i}>{d}</li>
                  ))}
                </ul>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Completion Panel */}
        {isComplete && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-5 space-y-4 rounded-2xl border p-5"
            style={{
              backgroundColor: "var(--brand-soft)",
              borderColor: "var(--brand-border)",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-extrabold uppercase tracking-wider" style={{ color: "var(--brand-text)" }}>
                  Challenge Complete
                </h3>
                {session.label && (
                  <StatusBadge
                    tone={
                      session.label === "Demonstrated Understanding"
                        ? "emerald"
                        : session.label === "Developing"
                          ? "amber"
                          : "slate"
                    }
                    solid
                  >
                    {session.label}
                  </StatusBadge>
                )}
              </div>
              <span className="font-mono-num text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                Attempts: {session.attempts} · Mistakes: {session.mistakes} · Hints: {session.hintsUsed}/{session.maxHints}
              </span>
            </div>

            <SolutionTable trace={session.trace} />

            <div className="flex flex-wrap gap-2">
              <GradientButton
                variant="primary"
                size="sm"
                leftIcon={<Shuffle className="h-3.5 w-3.5" />}
                onClick={() =>
                  onChangeProblem(
                    generateBinarySearchProblem({ length: problem.array.length, targetMode: "random" }),
                  )
                }
              >
                Next Random Challenge
              </GradientButton>
              <GradientButton
                variant="secondary"
                size="sm"
                leftIcon={<Play className="h-3.5 w-3.5" />}
                onClick={() => onOpenVisualizer(problem)}
              >
                Animate in Visualizer
              </GradientButton>
              <GradientButton
                variant="secondary"
                size="sm"
                leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                onClick={() => onOpenTutor(problem)}
              >
                Explain to AI Tutor
              </GradientButton>
              <GradientButton
                variant="ghost"
                size="sm"
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                onClick={handleRestart}
              >
                Retry Array
              </GradientButton>
            </div>
          </motion.div>
        )}
      </GlassCard>

      {/* Verified Steps Running Table */}
      {!isComplete && session.completedSteps.length > 0 && (
        <GlassCard as="section" aria-labelledby="practice-progress-table" className="p-5">
          <h3
            id="practice-progress-table"
            className="text-xs font-bold uppercase tracking-wider"
            style={{ color: "var(--brand-text)" }}
          >
            Your Verified Trace So Far
          </h3>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[26rem] border-collapse text-sm">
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
                {session.completedSteps.map((s) => (
                  <tr key={s.iter} className="border-b last:border-0" style={{ borderColor: "var(--border)" }}>
                    <td className="font-mono-num px-2.5 py-2 font-bold">{s.iter}</td>
                    <td className="font-mono-num px-2.5 py-2 font-semibold" style={{ color: "var(--low-text)" }}>{s.low}</td>
                    <td className="font-mono-num px-2.5 py-2 font-semibold" style={{ color: "var(--high-text)" }}>{s.high}</td>
                    <td className="font-mono-num px-2.5 py-2 font-bold" style={{ color: "var(--mid-text)" }}>{s.mid}</td>
                    <td className="font-mono-num px-2.5 py-2 font-semibold">{s.midValue}</td>
                    <td className="px-2.5 py-2 text-xs sm:text-sm" style={{ color: "var(--text-secondary)" }}>{s.decision}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>
      )}

      {/* Custom Generator Modal */}
      <Modal
        open={generatorOpen}
        onClose={() => setGeneratorOpen(false)}
        title="Custom Practice Array Generator"
        subtitle="Configure array length, target scenario, and signed integers."
        footer={
          <>
            <GradientButton variant="secondary" size="sm" onClick={() => setGeneratorOpen(false)}>
              Cancel
            </GradientButton>
            <GradientButton
              variant="primary"
              size="sm"
              leftIcon={<Sparkles className="h-3.5 w-3.5" />}
              onClick={handleGenerate}
            >
              Start Custom Challenge
            </GradientButton>
          </>
        }
      >
        <div className="space-y-5">
          <div>
            <div className="flex items-center justify-between text-sm">
              <label htmlFor="p-gen-len" className="font-semibold">
                Array Length
              </label>
              <span className="font-mono-num rounded-lg border px-2.5 py-0.5 text-xs font-bold" style={{ backgroundColor: "var(--brand-soft)", borderColor: "var(--brand-border)", color: "var(--brand-text)" }}>
                n = {genLength}
              </span>
            </div>
            <input
              id="p-gen-len"
              type="range"
              min={5}
              max={15}
              value={genLength}
              onChange={(e) => setGenLength(Number(e.target.value))}
              className="mt-2.5 w-full"
            />
          </div>

          <div>
            <p className="text-sm font-semibold">Target Mode</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(
                [
                  { id: "present", label: "Present Target", desc: "Exists in array" },
                  { id: "absent", label: "Absent Target", desc: "Trace low > high" },
                  { id: "boundary", label: "Boundary", desc: "First or last index" },
                  { id: "random", label: "Surprise Mix", desc: "Random challenge" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setGenMode(opt.id)}
                  className="cursor-pointer rounded-xl border p-3 text-left transition-all"
                  style={
                    genMode === opt.id
                      ? { backgroundColor: "var(--brand-soft)", borderColor: "var(--brand)" }
                      : { backgroundColor: "var(--surface-muted)", borderColor: "var(--border)" }
                  }
                >
                  <p className="text-xs font-bold" style={{ color: genMode === opt.id ? "var(--brand-text)" : "var(--text)" }}>
                    {opt.label}
                  </p>
                  <p className="mt-0.5 text-[11px]" style={{ color: "var(--text-muted)" }}>
                    {opt.desc}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <label
            className="flex cursor-pointer items-center justify-between rounded-xl border p-3.5"
            style={{ backgroundColor: "var(--surface-muted)", borderColor: "var(--border)" }}
          >
            <div>
              <span className="block text-sm font-semibold">Include Negative Values</span>
              <span className="block text-xs" style={{ color: "var(--text-muted)" }}>
                Strictly ascending signed integers.
              </span>
            </div>
            <input
              type="checkbox"
              checked={allowNegatives}
              onChange={(e) => setAllowNegatives(e.target.checked)}
              className="h-4 w-4 accent-violet-600"
            />
          </label>
        </div>
      </Modal>
    </div>
  );
}
