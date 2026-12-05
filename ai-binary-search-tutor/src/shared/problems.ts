// ============================================================================
// Configurable Binary Search practice problems — strictly within the Concept
// Card topic: sorted ascending, distinct integers, zero-indexed.
// ============================================================================
import { PRACTICE_ARRAY, TARGET } from "./conceptCard";

export type ProblemDifficulty = "intro" | "standard" | "challenge";

export interface PracticeProblem {
  id: string;
  title: string;
  description: string;
  difficulty: ProblemDifficulty;
  array: number[];
  target: number;
}

export const MIN_ARRAY_LENGTH = 3;
export const MAX_ARRAY_LENGTH = 15;

/** Canonical default problem from the Concept Card (must remain unchanged). */
export const DEFAULT_PROBLEM: PracticeProblem = {
  id: "classic-31",
  title: "Classic Trace (Concept Card)",
  description: "9 sorted elements — target is found in 3 middle checks.",
  difficulty: "standard",
  array: [...PRACTICE_ARRAY],
  target: TARGET,
};

/** Curated problem bank covering key Binary Search checkpoints & edge cases. */
export const PROBLEM_BANK: readonly PracticeProblem[] = [
  DEFAULT_PROBLEM,
  {
    id: "warmup-14",
    title: "Quick Warm-Up",
    description: "7 elements — practice computing mid and shifting high left.",
    difficulty: "intro",
    array: [4, 9, 14, 21, 28, 35, 42],
    target: 14,
  },
  {
    id: "absent-20",
    title: "Absent Target (Termination)",
    description: "Same classic array, target 20 is absent — trace until low > high.",
    difficulty: "standard",
    array: [...PRACTICE_ARRAY],
    target: 20,
  },
  {
    id: "boundary-first",
    title: "Left Boundary Check",
    description: "Target sits at index 0 — tests moving high = mid - 1 cleanly.",
    difficulty: "standard",
    array: [5, 11, 16, 22, 29, 34, 41, 48],
    target: 5,
  },
  {
    id: "boundary-last",
    title: "Right Boundary Check",
    description: "Target sits at the last index — tests odd/even floor division.",
    difficulty: "standard",
    array: [2, 7, 13, 19, 25, 33, 44, 51, 60, 72],
    target: 72,
  },
  {
    id: "negatives-challenge",
    title: "Signed Integers (11 Elements)",
    description: "Sorted ascending array with negative values — O(log n) in 4 checks max.",
    difficulty: "challenge",
    array: [-24, -15, -8, -3, 0, 6, 11, 19, 27, 36, 49],
    target: -8,
  },
  {
    id: "absent-large",
    title: "Large Array · Missing Target",
    description: "13 elements with an absent target — proves low > high termination.",
    difficulty: "challenge",
    array: [1, 6, 10, 15, 22, 29, 37, 45, 53, 62, 71, 84, 95],
    target: 50,
  },
];

/** Validate that a problem obeys the Concept Card assumptions:
 *  ascending strictly increasing distinct integers, length 3..15. */
export function isValidProblem(problem: Pick<PracticeProblem, "array" | "target">): boolean {
  if (!Array.isArray(problem.array)) return false;
  if (problem.array.length < MIN_ARRAY_LENGTH || problem.array.length > MAX_ARRAY_LENGTH) {
    return false;
  }
  if (!Number.isInteger(problem.target) || !Number.isFinite(problem.target)) return false;
  for (let i = 0; i < problem.array.length; i++) {
    const v = problem.array[i];
    if (!Number.isInteger(v) || !Number.isFinite(v)) return false;
    if (i > 0 && v <= problem.array[i - 1]) return false; // must be strictly ascending & distinct
  }
  return true;
}

export function isSameProblem(
  a: Pick<PracticeProblem, "array" | "target">,
  b: Pick<PracticeProblem, "array" | "target">,
): boolean {
  if (a.target !== b.target || a.array.length !== b.array.length) return false;
  for (let i = 0; i < a.array.length; i++) {
    if (a.array[i] !== b.array[i]) return false;
  }
  return true;
}

export type TargetPresence = "present" | "absent" | "boundary" | "random";

export interface GenerateProblemOptions {
  length?: number; // 5..15 (clamped to MIN..MAX)
  targetMode?: TargetPresence;
  allowNegatives?: boolean;
  /** Optional deterministic RNG returning [0, 1) for tests. */
  rng?: () => number;
}

/** Generate a fresh sorted, distinct Binary Search problem within the Concept Card topic. */
export function generateBinarySearchProblem(options: GenerateProblemOptions = {}): PracticeProblem {
  const rng = options.rng ?? Math.random;
  const rawLen = options.length ?? 9;
  const length = Math.max(MIN_ARRAY_LENGTH, Math.min(MAX_ARRAY_LENGTH, Math.round(rawLen)));
  const allowNegatives = options.allowNegatives ?? false;
  const mode: TargetPresence = options.targetMode ?? "present";

  const array: number[] = [];
  let current = allowNegatives
    ? Math.floor(rng() * 30) - 25
    : Math.floor(rng() * 8) + 2;

  for (let i = 0; i < length; i++) {
    array.push(current);
    const step = Math.floor(rng() * 8) + 2; // gap >= 2 so absent targets always exist between neighbors
    current += step;
  }

  let effectiveMode = mode;
  if (effectiveMode === "random") {
    const r = rng();
    effectiveMode = r < 0.65 ? "present" : r < 0.85 ? "absent" : "boundary";
  }

  let target: number;
  let descSuffix: string;

  if (effectiveMode === "boundary") {
    const pickFirst = rng() < 0.5;
    target = pickFirst ? array[0] : array[length - 1];
    descSuffix = pickFirst ? "target at index 0" : `target at last index (${length - 1})`;
  } else if (effectiveMode === "absent") {
    // Pick a gap between two adjacent elements (guaranteed gap >= 2)
    const gapIndex = Math.floor(rng() * (length - 1));
    target = array[gapIndex] + 1;
    descSuffix = "absent target — trace until low > high";
  } else {
    // Present target — prefer non-initial-mid indices so the search takes >= 2 steps when possible
    const firstMid = Math.floor((length - 1) / 2);
    const candidates = array.map((_, idx) => idx).filter((idx) => idx !== firstMid);
    const chosenIdx = candidates.length > 0
      ? candidates[Math.floor(rng() * candidates.length)]
      : firstMid;
    target = array[chosenIdx];
    descSuffix = "target present in sorted array";
  }

  const difficulty: ProblemDifficulty =
    length <= 7 ? "intro" : length <= 10 ? "standard" : "challenge";

  const suffix = Math.floor(rng() * 9000 + 1000);
  return {
    id: `custom-${length}-${target}-${suffix}`,
    title: `Generated (${length} elements, target ${target})`,
    description: `${length} sorted distinct integers — ${descSuffix}.`,
    difficulty,
    array,
    target,
  };
}
