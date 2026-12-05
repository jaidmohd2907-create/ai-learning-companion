// ============================================================================
// Local-only Learning Progress Store for the Learning Dashboard.
// Stores anonymous learning metrics strictly in browser localStorage.
// Zero personal data, zero user accounts, zero external analytics.
// ============================================================================
import type { Label, MisconceptionTag } from "../shared/types";

export const PROGRESS_STORAGE_KEY = "alc_binary_search_progress_v1";
const MAX_STORED_SESSIONS = 100;

export type LearningMode = "tutor" | "practice";

export interface CompletedSession {
  id: string;
  mode: LearningMode;
  problemId: string;
  problemTitle: string;
  arrayLength: number;
  target: number;
  solvedCorrectly: boolean;
  hintsUsed: number;
  turnsOrAttempts: number;
  label: Label;
  completedAt: number; // epoch ms
  misconceptions: Exclude<MisconceptionTag, null>[];
}

export interface ProgressData {
  version: 1;
  sessions: CompletedSession[];
}

export type OverallLevel = Label | "Not Started";

export interface DashboardStats {
  problemsAttempted: number;
  correctAnswers: number;
  hintsUsed: number;
  understandingLevel: OverallLevel;
  completedSessions: number;
  distinctProblemsSolved: number;
  tutorSessions: number;
  practiceSessions: number;
  labelCounts: Record<Label, number>;
  misconceptionCounts: Record<string, number>;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  current: number;
  target: number;
}

/** Return the set of distinct problem IDs solved correctly by the learner. */
export function getSolvedProblemIds(progress: ProgressData): Set<string> {
  const solved = new Set<string>();
  for (const s of progress.sessions) {
    if (s.solvedCorrectly) solved.add(s.problemId);
  }
  return solved;
}

/** Compute real learning achievements & milestones purely from recorded sessions (never fake). */
export function computeAchievements(progress: ProgressData): Achievement[] {
  const sessions = progress.sessions;
  const solvedIds = getSolvedProblemIds(progress);
  const zeroHintMasteryCount = sessions.filter(
    (s) => s.solvedCorrectly && s.hintsUsed === 0 && s.label === "Demonstrated Understanding",
  ).length;
  const hasTutor = sessions.some((s) => s.mode === "tutor");
  const hasPractice = sessions.some((s) => s.mode === "practice");
  const edgeSolved = sessions.some(
    (s) =>
      s.solvedCorrectly &&
      (s.problemId.includes("absent") || s.problemId.includes("boundary") || s.problemId.includes("negatives")),
  );

  return [
    {
      id: "first-session",
      title: "First Trace Complete",
      description: "Complete your first AI Tutor or Practice Mode session.",
      unlocked: sessions.length >= 1,
      current: Math.min(sessions.length, 1),
      target: 1,
    },
    {
      id: "zero-hint-mastery",
      title: "Independent Thinker",
      description: "Earn Demonstrated Understanding with 0 hints used.",
      unlocked: zeroHintMasteryCount >= 1,
      current: Math.min(zeroHintMasteryCount, 1),
      target: 1,
    },
    {
      id: "dual-mode",
      title: "Full-Stack Learner",
      description: "Complete sessions in both AI Tutor and Practice Mode.",
      unlocked: hasTutor && hasPractice,
      current: (hasTutor ? 1 : 0) + (hasPractice ? 1 : 0),
      target: 2,
    },
    {
      id: "edge-explorer",
      title: "Edge-Case Explorer",
      description: "Solve an absent-target, boundary, or signed-integer challenge.",
      unlocked: edgeSolved,
      current: edgeSolved ? 1 : 0,
      target: 1,
    },
    {
      id: "three-challenges",
      title: "Binary Search Architect",
      description: "Solve 3 distinct Binary Search problems correctly.",
      unlocked: solvedIds.size >= 3,
      current: Math.min(solvedIds.size, 3),
      target: 3,
    },
    {
      id: "five-sessions",
      title: "Consistent Scholar",
      description: "Complete 5 Binary Search learning sessions.",
      unlocked: sessions.length >= 5,
      current: Math.min(sessions.length, 5),
      target: 5,
    },
  ];
}

export function emptyProgress(): ProgressData {
  return { version: 1, sessions: [] };
}

export function recordSession(
  progress: ProgressData,
  input: Omit<CompletedSession, "id" | "completedAt"> & { id?: string; completedAt?: number },
): ProgressData {
  const entry: CompletedSession = {
    id: input.id ?? `sess-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    completedAt: input.completedAt ?? Date.now(),
    mode: input.mode,
    problemId: input.problemId,
    problemTitle: input.problemTitle,
    arrayLength: input.arrayLength,
    target: input.target,
    solvedCorrectly: input.solvedCorrectly,
    hintsUsed: Math.max(0, input.hintsUsed),
    turnsOrAttempts: Math.max(1, input.turnsOrAttempts),
    label: input.label,
    misconceptions: [...new Set(input.misconceptions)],
  };
  return {
    version: 1,
    sessions: [entry, ...progress.sessions].slice(0, MAX_STORED_SESSIONS),
  };
}

/** Compute overall understanding level purely from completed sessions. */
export function computeOverallUnderstanding(sessions: readonly CompletedSession[]): OverallLevel {
  if (sessions.length === 0) return "Not Started";

  // Weight recent sessions (up to last 5) so learners see their growth reflected!
  const recent = sessions.slice(0, 5);
  const scores: number[] = recent.map((s) =>
    s.label === "Demonstrated Understanding" ? 2 : s.label === "Developing" ? 1 : 0,
  );
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;

  if (avg >= 1.6) return "Demonstrated Understanding";
  if (avg >= 0.75) return "Developing";
  return "Getting Started";
}

export function computeDashboardStats(progress: ProgressData): DashboardStats {
  const sessions = progress.sessions;
  const labelCounts: Record<Label, number> = {
    "Demonstrated Understanding": 0,
    Developing: 0,
    "Getting Started": 0,
  };
  const misconceptionCounts: Record<string, number> = {};
  const solvedIds = new Set<string>();

  let correctAnswers = 0;
  let hintsUsed = 0;
  let tutorSessions = 0;
  let practiceSessions = 0;

  for (const s of sessions) {
    if (s.solvedCorrectly) {
      correctAnswers += 1;
      solvedIds.add(s.problemId);
    }
    hintsUsed += s.hintsUsed;
    if (s.mode === "tutor") tutorSessions += 1;
    else practiceSessions += 1;
    if (s.label in labelCounts) labelCounts[s.label] += 1;
    for (const m of s.misconceptions) {
      misconceptionCounts[m] = (misconceptionCounts[m] ?? 0) + 1;
    }
  }

  return {
    problemsAttempted: sessions.length,
    correctAnswers,
    hintsUsed,
    understandingLevel: computeOverallUnderstanding(sessions),
    completedSessions: sessions.length,
    distinctProblemsSolved: solvedIds.size,
    tutorSessions,
    practiceSessions,
    labelCounts,
    misconceptionCounts,
  };
}

function isValidSession(x: unknown): x is CompletedSession {
  if (!x || typeof x !== "object") return false;
  const s = x as Record<string, unknown>;
  return (
    typeof s.id === "string" &&
    (s.mode === "tutor" || s.mode === "practice") &&
    typeof s.problemId === "string" &&
    typeof s.problemTitle === "string" &&
    typeof s.arrayLength === "number" &&
    typeof s.target === "number" &&
    typeof s.solvedCorrectly === "boolean" &&
    typeof s.hintsUsed === "number" &&
    typeof s.turnsOrAttempts === "number" &&
    (s.label === "Demonstrated Understanding" || s.label === "Developing" || s.label === "Getting Started") &&
    typeof s.completedAt === "number" &&
    Array.isArray(s.misconceptions)
  );
}

export function parseProgressJson(raw: string | null): ProgressData {
  if (!raw) return emptyProgress();
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (parsed && parsed.version === 1 && Array.isArray(parsed.sessions)) {
      return {
        version: 1,
        sessions: parsed.sessions.filter(isValidSession).slice(0, MAX_STORED_SESSIONS),
      };
    }
    return emptyProgress();
  } catch {
    return emptyProgress();
  }
}

export function loadProgress(): ProgressData {
  if (typeof window === "undefined" || !window.localStorage) return emptyProgress();
  try {
    return parseProgressJson(window.localStorage.getItem(PROGRESS_STORAGE_KEY));
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(progress: ProgressData): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearProgress(): ProgressData {
  const fresh = emptyProgress();
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      window.localStorage.removeItem(PROGRESS_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
  return fresh;
}
