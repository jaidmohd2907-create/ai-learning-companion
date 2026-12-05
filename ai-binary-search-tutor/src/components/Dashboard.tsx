import { motion } from "framer-motion";
import {
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  Lightbulb,
  Lock,
  PenTool,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  Trophy,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  computeAchievements,
  computeDashboardStats,
  getSolvedProblemIds,
  type OverallLevel,
  type ProgressData,
} from "../engine/progressStore";
import { PROBLEM_BANK, type PracticeProblem } from "../shared/problems";
import type { Label } from "../shared/types";
import { DIFFICULTY_META } from "./ui/difficulty";
import { EmptyState } from "./ui/EmptyState";
import { GlassCard } from "./ui/GlassCard";
import { GradientButton } from "./ui/GradientButton";
import { Modal } from "./ui/Modal";
import { ProgressBar } from "./ui/ProgressBar";
import { StatusBadge, type BadgeTone } from "./ui/StatusBadge";
import { Tooltip } from "./ui/Tooltip";

interface Props {
  progress: ProgressData;
  onResetProgress: () => void;
  onJumpToMode: (mode: "tutor" | "practice" | "visualizer") => void;
  onLaunchChallenge?: (problem: PracticeProblem) => void;
}

const LEVEL_TONE: Record<OverallLevel, BadgeTone> = {
  "Demonstrated Understanding": "emerald",
  Developing: "amber",
  "Getting Started": "slate",
  "Not Started": "slate",
};

const LABEL_TONE: Record<Label, BadgeTone> = {
  "Demonstrated Understanding": "emerald",
  Developing: "amber",
  "Getting Started": "slate",
};

const MISCONCEPTION_LABELS: Record<string, { title: string; tip: string }> = {
  linear_scan: {
    title: "Linear Scanning",
    tip: "Jump directly to mid = floor((low + high) / 2) and eliminate half the sorted array each step.",
  },
  unsorted_ok: {
    title: "Sorted Order Invariant",
    tip: "Binary Search requires sorted input — order guarantees which half can be safely discarded.",
  },
  wrong_mid: {
    title: "Midpoint Formula",
    tip: "Always round down with floor((low + high) / 2), and remember mid is an index, not a[mid].",
  },
  wrong_update: {
    title: "Pointer Updates",
    tip: "Use low = mid + 1 when a[mid] < target and high = mid - 1 when a[mid] > target to avoid re-checking mid.",
  },
  off_by_one: {
    title: "Zero-Indexing & Boundaries",
    tip: "Start at low = 0, high = n - 1, and continue while low <= high (stop only when low > high).",
  },
  incomplete: {
    title: "Complete Trace Details",
    tip: "Include initial low/high, every mid with value, pointer updates, final result, and check count.",
  },
};

function formatTime(epoch: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(epoch));
  } catch {
    return "Just now";
  }
}

export function Dashboard({ progress, onResetProgress, onJumpToMode, onLaunchChallenge }: Props) {
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const stats = useMemo(() => computeDashboardStats(progress), [progress]);
  const achievements = useMemo(() => computeAchievements(progress), [progress]);
  const solvedIds = useMemo(() => getSolvedProblemIds(progress), [progress]);

  const totalSessions = stats.completedSessions;
  const accuracyPct = totalSessions > 0 ? Math.round((stats.correctAnswers / totalSessions) * 100) : 0;
  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const presetSolvedCount = PROBLEM_BANK.filter((p) => solvedIds.has(p.id)).length;
  const presetPct = Math.round((presetSolvedCount / PROBLEM_BANK.length) * 100);

  // Recent 10 sessions in chronological order (oldest -> newest) for the real performance chart
  const chartSessions = useMemo(() => [...progress.sessions].slice(0, 10).reverse(), [progress.sessions]);

  // Tutor vs Practice real accuracy breakdown
  const modeStats = useMemo(() => {
    const tutor = progress.sessions.filter((s) => s.mode === "tutor");
    const practice = progress.sessions.filter((s) => s.mode === "practice");
    const tutorSolved = tutor.filter((s) => s.solvedCorrectly).length;
    const practiceSolved = practice.filter((s) => s.solvedCorrectly).length;
    return {
      tutorTotal: tutor.length,
      tutorSolved,
      tutorRate: tutor.length > 0 ? Math.round((tutorSolved / tutor.length) * 100) : 0,
      practiceTotal: practice.length,
      practiceSolved,
      practiceRate: practice.length > 0 ? Math.round((practiceSolved / practice.length) * 100) : 0,
    };
  }, [progress.sessions]);

  const misconceptionEntries = Object.entries(stats.misconceptionCounts).sort((a, b) => b[1] - a[1]);

  // SVG Radial Donut math
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (accuracyPct / 100) * circumference;

  return (
    <div className="flex flex-col gap-5">
      {/* ======================== HERO ANALYTICS HEADER & KPI ROW ======================== */}
      <GlassCard elevated as="section" aria-labelledby="dashboard-heading" className="p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="dashboard-heading" className="text-xl font-extrabold sm:text-2xl">
                Learning Analytics Dashboard
              </h2>
              <StatusBadge tone="emerald" icon={<ShieldCheck className="h-3 w-3" />}>
                Local-Only · Zero PII
              </StatusBadge>
            </div>
            <p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>
              Real performance metrics computed strictly from your completed AI Tutor and Practice sessions.
            </p>
          </div>

          {totalSessions > 0 && (
            <GradientButton
              variant="secondary"
              size="xs"
              leftIcon={<Trash2 className="h-3.5 w-3.5" />}
              onClick={() => setConfirmResetOpen(true)}
            >
              Reset Local Progress
            </GradientButton>
          )}
        </div>

        {/* 5 Real KPI Stat Cards */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[
            {
              label: "Problems Attempted",
              value: String(stats.problemsAttempted),
              sub: `${stats.distinctProblemsSolved} unique solved`,
              Icon: Target,
              accent: "var(--brand-text)",
              bg: "var(--brand-soft)",
            },
            {
              label: "Correct Answers",
              value: String(stats.correctAnswers),
              sub: totalSessions > 0 ? `${accuracyPct}% success rate` : "No attempts yet",
              Icon: CheckCircle2,
              accent: "var(--found-text)",
              bg: "var(--found-bg)",
            },
            {
              label: "Hints Used",
              value: String(stats.hintsUsed),
              sub: totalSessions > 0 ? `${(stats.hintsUsed / totalSessions).toFixed(1)} avg / session` : "0 hints used",
              Icon: Lightbulb,
              accent: "var(--mid-text)",
              bg: "var(--mid-bg)",
            },
            {
              label: "Understanding Level",
              value: stats.understandingLevel,
              sub: totalSessions > 0 ? "Weighted recent mastery" : "Complete 1 session",
              Icon: Award,
              accent: "var(--high-text)",
              bg: "var(--high-bg)",
              isText: true,
            },
            {
              label: "Completed Sessions",
              value: String(stats.completedSessions),
              sub: `${stats.tutorSessions} Tutor · ${stats.practiceSessions} Practice`,
              Icon: Flame,
              accent: "var(--low-text)",
              bg: "var(--low-bg)",
            },
          ].map((kpi) => {
            const Icon = kpi.Icon;
            return (
              <motion.article
                key={kpi.label}
                whileHover={{ y: -2 }}
                transition={{ duration: 0.16 }}
                className="rounded-2xl border p-4 transition-colors"
                style={{
                  backgroundColor: "var(--surface-muted)",
                  borderColor: "var(--border)",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                    {kpi.label}
                  </p>
                  <span
                    className="flex h-7 w-7 items-center justify-center rounded-lg"
                    style={{ backgroundColor: kpi.bg, color: kpi.accent }}
                    aria-hidden="true"
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                </div>
                <p
                  className={
                    kpi.isText
                      ? "mt-2.5 text-sm font-extrabold leading-snug sm:text-base"
                      : "font-mono-num mt-2 text-2xl font-extrabold sm:text-3xl"
                  }
                  style={{ color: kpi.isText ? kpi.accent : "var(--text)" }}
                >
                  {kpi.value}
                </p>
                <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>
                  {kpi.sub}
                </p>
              </motion.article>
            );
          })}
        </div>
      </GlassCard>

      {/* ======================== PROGRESS CHARTS & PERFORMANCE ANALYTICS ======================== */}
      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        {/* Left Chart: Session Mastery Trend */}
        <GlassCard as="section" aria-labelledby="trend-chart-heading" className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3
                id="trend-chart-heading"
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--brand-text)" }}
              >
                Recent Session Performance
              </h3>
              <p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
                Understanding tier across your last {Math.max(1, chartSessions.length)} recorded session
                {chartSessions.length === 1 ? "" : "s"}
              </p>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1" style={{ color: "var(--found-text)" }}>
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--found-badge)" }} />
                Mastered
              </span>
              <span className="inline-flex items-center gap-1" style={{ color: "var(--mid-text)" }}>
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--mid-badge)" }} />
                Developing
              </span>
              <span className="inline-flex items-center gap-1" style={{ color: "var(--text-muted)" }}>
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--text-muted)" }} />
                Started
              </span>
            </div>
          </div>

          {chartSessions.length === 0 ? (
            <EmptyState
              className="mt-4"
              icon={<BarChart3 className="h-5 w-5" />}
              title="No chart data yet"
              description="Complete your first AI Tutor run or Practice Mode challenge to plot your real Binary Search mastery trajectory."
              actions={
                <>
                  <GradientButton
                    variant="primary"
                    size="xs"
                    leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                    onClick={() => onJumpToMode("tutor")}
                  >
                    Start AI Tutor
                  </GradientButton>
                  <GradientButton
                    variant="secondary"
                    size="xs"
                    leftIcon={<PenTool className="h-3.5 w-3.5" />}
                    onClick={() => onJumpToMode("practice")}
                  >
                    Try Practice Mode
                  </GradientButton>
                </>
              }
            />
          ) : (
            <div
              className="mt-4 rounded-2xl border p-4"
              style={{ backgroundColor: "var(--surface-muted)", borderColor: "var(--border)" }}
            >
              <div className="flex h-44 items-end gap-2 sm:gap-3">
                {chartSessions.map((s, idx) => {
                  const pct =
                    s.label === "Demonstrated Understanding"
                      ? 100
                      : s.label === "Developing"
                        ? 64
                        : 30;
                  const fill =
                    s.label === "Demonstrated Understanding"
                      ? "linear-gradient(180deg, #34d399 0%, #059669 100%)"
                      : s.label === "Developing"
                        ? "linear-gradient(180deg, #fbbf24 0%, #d97706 100%)"
                        : "linear-gradient(180deg, #94a3b8 0%, #64748b 100%)";

                  return (
                    <div key={s.id} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                      <Tooltip
                        content={`${s.problemTitle} (${s.mode === "tutor" ? "AI Tutor" : "Practice"}) · ${s.label} · ${s.hintsUsed} hint${s.hintsUsed === 1 ? "" : "s"}`}
                      >
                        <div className="flex h-36 w-full max-w-[42px] items-end justify-center">
                          <motion.div
                            initial={{ height: 0 }}
                            animate={{ height: `${pct}%` }}
                            transition={{ duration: 0.5, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
                            className="w-full rounded-t-xl border border-white/15 shadow-sm"
                            style={{ backgroundImage: fill }}
                          />
                        </div>
                      </Tooltip>
                      <span className="font-mono-num text-[10px] font-semibold" style={{ color: "var(--text-muted)" }}>
                        #{idx + 1}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="mt-2 flex items-center justify-between border-t pt-2.5 text-[11px]" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>
                <span>Older sessions</span>
                <span>Most recent</span>
              </div>
            </div>
          )}
        </GlassCard>

        {/* Right Chart: Mastery Donut + Mode Performance */}
        <GlassCard as="section" aria-labelledby="accuracy-donut-heading" className="p-5">
          <h3
            id="accuracy-donut-heading"
            className="text-xs font-bold uppercase tracking-wider"
            style={{ color: "var(--brand-text)" }}
          >
            Quiz &amp; Tutor Performance
          </h3>

          <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row">
            {/* Radial SVG Accuracy Ring */}
            <div className="relative flex h-32 w-32 shrink-0 items-center justify-center">
              <svg className="h-32 w-32 -rotate-90" viewBox="0 0 108 108" aria-hidden="true">
                <circle
                  cx="54"
                  cy="54"
                  r={radius}
                  fill="none"
                  stroke="var(--border)"
                  strokeWidth="10"
                />
                <motion.circle
                  cx="54"
                  cy="54"
                  r={radius}
                  fill="none"
                  stroke="url(#dash-ring-grad)"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  initial={{ strokeDashoffset: circumference }}
                  animate={{ strokeDashoffset: dashOffset }}
                  transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                />
                <defs>
                  <linearGradient id="dash-ring-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#8b5cf6" />
                    <stop offset="100%" stopColor="#10b981" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-mono-num text-2xl font-extrabold" style={{ color: "var(--text)" }}>
                  {accuracyPct}%
                </span>
                <span className="text-[10px] font-semibold uppercase" style={{ color: "var(--text-muted)" }}>
                  Accuracy
                </span>
              </div>
            </div>

            {/* Mode Breakdown Bars */}
            <div className="w-full flex-1 space-y-3.5">
              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-semibold" style={{ color: "var(--text)" }}>
                    AI Tutor Runs
                  </span>
                  <span className="font-mono-num" style={{ color: "var(--text-muted)" }}>
                    {modeStats.tutorSolved}/{modeStats.tutorTotal} solved
                  </span>
                </div>
                <ProgressBar value={modeStats.tutorRate} tone="brand" height="md" />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-semibold" style={{ color: "var(--text)" }}>
                    Practice Challenges
                  </span>
                  <span className="font-mono-num" style={{ color: "var(--text-muted)" }}>
                    {modeStats.practiceSolved}/{modeStats.practiceTotal} solved
                  </span>
                </div>
                <ProgressBar value={modeStats.practiceRate} tone="emerald" height="md" />
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <StatusBadge tone="emerald">
                  Demonstrated: {stats.labelCounts["Demonstrated Understanding"]}
                </StatusBadge>
                <StatusBadge tone="amber">Developing: {stats.labelCounts.Developing}</StatusBadge>
                <StatusBadge tone="slate">Started: {stats.labelCounts["Getting Started"]}</StatusBadge>
              </div>
            </div>
          </div>
        </GlassCard>
      </div>

      {/* ======================== COMPLETED CHALLENGES & ACHIEVEMENTS ======================== */}
      <div className="grid gap-5 lg:grid-cols-[1fr_1.15fr]">
        {/* Curated Challenges Progress */}
        <GlassCard as="section" aria-labelledby="challenge-progress-heading" className="p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3
                id="challenge-progress-heading"
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--brand-text)" }}
              >
                Completed Challenges
              </h3>
              <p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
                {presetSolvedCount} of {PROBLEM_BANK.length} curated Binary Search problems mastered
              </p>
            </div>
            <span className="font-mono-num text-sm font-extrabold" style={{ color: "var(--found-text)" }}>
              {presetPct}%
            </span>
          </div>

          <ProgressBar value={presetPct} tone="emerald" height="md" className="mt-3" />

          <ul className="mt-4 space-y-2">
            {PROBLEM_BANK.map((p) => {
              const solved = solvedIds.has(p.id);
              const meta = DIFFICULTY_META[p.difficulty];
              return (
                <li
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 transition-colors hover:bg-[var(--surface-hover)]"
                  style={{
                    backgroundColor: solved ? "var(--success-bg)" : "var(--surface-muted)",
                    borderColor: solved ? "var(--success-border)" : "var(--border)",
                  }}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {solved ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: "var(--found-text)" }} aria-hidden="true" />
                    ) : (
                      <span
                        className="h-4 w-4 shrink-0 rounded-full border-2"
                        style={{ borderColor: "var(--border-strong)" }}
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold sm:text-sm" style={{ color: "var(--text)" }}>
                        {p.title}
                      </p>
                      <p className="font-mono-num text-[11px]" style={{ color: "var(--text-muted)" }}>
                        n={p.array.length} · target={p.target}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
                    {onLaunchChallenge && (
                      <button
                        type="button"
                        onClick={() => onLaunchChallenge(p)}
                        className="cursor-pointer rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors hover:bg-[var(--surface)]"
                        style={{ borderColor: "var(--border-strong)", color: "var(--brand-text)" }}
                      >
                        {solved ? "Replay" : "Solve"}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </GlassCard>

        {/* Achievements & Learning Milestones */}
        <GlassCard as="section" aria-labelledby="achievements-heading" className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3
                id="achievements-heading"
                className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--brand-text)" }}
              >
                <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                Achievements &amp; Milestones
              </h3>
              <p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
                Unlocked automatically as you prove Binary Search understanding.
              </p>
            </div>
            <StatusBadge tone="purple" className="font-mono-num">
              {unlockedCount}/{achievements.length} Unlocked
            </StatusBadge>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {achievements.map((ach) => {
              const pct = Math.round((ach.current / ach.target) * 100);
              return (
                <motion.div
                  key={ach.id}
                  whileHover={{ y: -2 }}
                  transition={{ duration: 0.14 }}
                  className="rounded-2xl border p-3.5 transition-all"
                  style={
                    ach.unlocked
                      ? {
                          backgroundColor: "var(--brand-soft)",
                          borderColor: "var(--brand-border)",
                        }
                      : {
                          backgroundColor: "var(--surface-muted)",
                          borderColor: "var(--border)",
                          opacity: 0.82,
                        }
                  }
                >
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border"
                      style={
                        ach.unlocked
                          ? {
                              backgroundImage: "var(--brand-gradient)",
                              borderColor: "transparent",
                              color: "#ffffff",
                            }
                          : {
                              backgroundColor: "var(--surface)",
                              borderColor: "var(--border)",
                              color: "var(--text-muted)",
                            }
                      }
                      aria-hidden="true"
                    >
                      {ach.unlocked ? <Award className="h-4 w-4" /> : <Lock className="h-3.5 w-3.5" />}
                    </div>
                    <StatusBadge tone={ach.unlocked ? "emerald" : "slate"} className="font-mono-num">
                      {ach.unlocked ? "Unlocked" : `${ach.current}/${ach.target}`}
                    </StatusBadge>
                  </div>

                  <h4 className="mt-2.5 text-sm font-bold" style={{ color: "var(--text)" }}>
                    {ach.title}
                  </h4>
                  <p className="mt-0.5 text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
                    {ach.description}
                  </p>
                  <ProgressBar
                    value={pct}
                    tone={ach.unlocked ? "emerald" : "brand"}
                    className="mt-3"
                  />
                </motion.div>
              );
            })}
          </div>
        </GlassCard>
      </div>

      {/* ======================== FOCUS AREAS & RECENT LEARNING ACTIVITY ======================== */}
      <div className="grid gap-5 lg:grid-cols-[0.9fr_1.4fr]">
        {/* Personalized Focus Areas */}
        <GlassCard as="section" aria-labelledby="focus-areas-heading" className="p-5">
          <h3
            id="focus-areas-heading"
            className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider"
            style={{ color: "var(--brand-text)" }}
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            Personalized Focus Areas
          </h3>

          {misconceptionEntries.length === 0 ? (
            <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              {totalSessions === 0
                ? "Complete a tutoring run or practice challenge to receive personalized coaching based on your actual reasoning."
                : "Excellent consistency — no recurring misconceptions detected! Try an Advanced or Absent Target challenge next."}
            </p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {misconceptionEntries.slice(0, 4).map(([tag, count]) => {
                const info = MISCONCEPTION_LABELS[tag] ?? {
                  title: tag,
                  tip: "Review the Concept Card algorithm steps.",
                };
                return (
                  <li
                    key={tag}
                    className="rounded-xl border p-3.5"
                    style={{ backgroundColor: "var(--surface-muted)", borderColor: "var(--border)" }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold" style={{ color: "var(--text)" }}>
                        {info.title}
                      </span>
                      <StatusBadge tone="amber" className="font-mono-num">
                        {count}× noted
                      </StatusBadge>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                      {info.tip}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="mt-4 flex items-center justify-between rounded-xl border p-3 text-xs" style={{ backgroundColor: "var(--surface-muted)", borderColor: "var(--border)" }}>
            <span style={{ color: "var(--text-muted)" }}>Current standing</span>
            <StatusBadge tone={LEVEL_TONE[stats.understandingLevel]} dot>
              {stats.understandingLevel}
            </StatusBadge>
          </div>
        </GlassCard>

        {/* Recent Learning Activity Log */}
        <GlassCard as="section" aria-labelledby="sessions-log-heading" className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3
                id="sessions-log-heading"
                className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--brand-text)" }}
              >
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                Recent Learning Activity
              </h3>
              <p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
                Most recent completed sessions appear first.
              </p>
            </div>
          </div>

          {totalSessions === 0 ? (
            <EmptyState
              className="mt-4"
              icon={<Sparkles className="h-5 w-5" />}
              title="Ready for your first session"
              description="Trace a sorted array with the AI Tutor, step through a challenge in Practice Mode, or watch the Visualizer."
              actions={
                <>
                  <GradientButton
                    variant="primary"
                    size="xs"
                    leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                    onClick={() => onJumpToMode("tutor")}
                  >
                    AI Tutor
                  </GradientButton>
                  <GradientButton
                    variant="secondary"
                    size="xs"
                    leftIcon={<PlayCircle className="h-3.5 w-3.5" />}
                    onClick={() => onJumpToMode("visualizer")}
                  >
                    Visualizer
                  </GradientButton>
                </>
              }
            />
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[34rem] border-collapse text-sm">
                <thead>
                  <tr
                    className="border-b text-left text-[11px] font-bold uppercase tracking-wider"
                    style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
                  >
                    <th scope="col" className="px-2.5 py-2">Mode</th>
                    <th scope="col" className="px-2.5 py-2">Challenge</th>
                    <th scope="col" className="px-2.5 py-2">Outcome</th>
                    <th scope="col" className="px-2.5 py-2">Hints</th>
                    <th scope="col" className="px-2.5 py-2">Mastery</th>
                    <th scope="col" className="px-2.5 py-2">When</th>
                  </tr>
                </thead>
                <tbody>
                  {progress.sessions.slice(0, 12).map((s) => (
                    <tr
                      key={s.id}
                      className="border-b last:border-0 transition-colors hover:bg-[var(--surface-hover)]"
                      style={{ borderColor: "var(--border)" }}
                    >
                      <td className="px-2.5 py-2.5">
                        <StatusBadge tone={s.mode === "tutor" ? "purple" : "blue"}>
                          {s.mode === "tutor" ? "AI Tutor" : "Practice"}
                        </StatusBadge>
                      </td>
                      <td className="px-2.5 py-2.5">
                        <span className="font-semibold" style={{ color: "var(--text)" }}>
                          {s.problemTitle}
                        </span>
                        <span className="font-mono-num ml-1.5 text-[11px]" style={{ color: "var(--text-muted)" }}>
                          (n={s.arrayLength}, t={s.target})
                        </span>
                      </td>
                      <td className="px-2.5 py-2.5 text-xs font-bold">
                        {s.solvedCorrectly ? (
                          <span style={{ color: "var(--found-text)" }}>✓ Solved</span>
                        ) : (
                          <span style={{ color: "var(--text-muted)" }}>Solution shown</span>
                        )}
                      </td>
                      <td className="font-mono-num px-2.5 py-2.5 text-xs font-semibold">{s.hintsUsed}</td>
                      <td className="px-2.5 py-2.5">
                        <StatusBadge tone={LABEL_TONE[s.label]} solid>
                          {s.label}
                        </StatusBadge>
                      </td>
                      <td className="px-2.5 py-2.5 text-xs" style={{ color: "var(--text-muted)" }}>
                        {formatTime(s.completedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>
      </div>

      {/* Responsive Confirmation Modal for Reset Local Progress */}
      <Modal
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        title="Reset Local Learning Progress?"
        subtitle="This clears all locally stored session history, challenge completion checkmarks, and unlocked achievements on this browser."
        maxWidthClass="max-w-md"
        footer={
          <>
            <GradientButton variant="secondary" size="sm" onClick={() => setConfirmResetOpen(false)}>
              Cancel
            </GradientButton>
            <GradientButton
              variant="danger"
              size="sm"
              leftIcon={<Trash2 className="h-3.5 w-3.5" />}
              onClick={() => {
                onResetProgress();
                setConfirmResetOpen(false);
              }}
            >
              Confirm Reset
            </GradientButton>
          </>
        }
      >
        <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
          You currently have <strong className="font-mono-num">{totalSessions}</strong> completed learning session
          {totalSessions === 1 ? "" : "s"} saved locally. This action cannot be undone.
        </p>
      </Modal>
    </div>
  );
}
