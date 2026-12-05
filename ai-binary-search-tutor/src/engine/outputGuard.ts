// ============================================================================
// Output guard — pure functions, enforced in code AFTER generation.
// - A clarifying question must contain NO clue: no digits at all, no array
//   values, and none of the forbidden technique words.
// - Hint 1 / Hint 2 must NOT contain the final answer: final index (or absent
//   outcome), the full mid sequence, the inspection count, or hidden array
//   values (the target itself is allowed as part of the problem statement).
// - A hint must never exceed its level (hint 1 may not contain hint-2-level
//   "narrow the range" content).
// Works dynamically for the default Concept Card problem AND any valid
// configurable Binary Search problem.
// ============================================================================
import { PRACTICE_ARRAY, TARGET } from "../shared/conceptCard";
import { computeTrace } from "../shared/trace";
import type { ActiveProblem } from "../shared/types";
import { FORBIDDEN_CLARIFICATION_WORDS } from "../prompts/guardrails";

export interface GuardResult {
  ok: boolean;
  violations: string[];
}

const ok: GuardResult = { ok: true, violations: [] };

function fail(violations: string[]): GuardResult {
  return { ok: violations.length === 0, violations };
}

const NUMBER_WORDS: Record<number, string> = {
  1: "one",
  2: "two",
  3: "three",
  4: "four",
  5: "five",
  6: "six",
};

/** Content that would let a hint exceed hint level 1. */
const HINT2_ONLY_PATTERNS: [RegExp, string][] = [
  [/\bdiscard/i, "discard"],
  [/\bnarrow/i, "narrow"],
  [/\bnew\s+(low|high)\b/i, "new low/high"],
  [/\b(which|what)\s+(half|side)\b/i, "which half/side"],
  [/\b(low|high)\s*=\s*mid\b/i, "low/high = mid"],
  [/\bright\s+half\b|\bleft\s+half\b/i, "right/left half"],
];

const ABSENT_SPOILER_PATTERNS: [RegExp, string][] = [
  [/\bnot\s+(present|found|in\s+the\s+array)\b/i, "absent outcome spoiler"],
  [/\bisn'?t\s+in\s+the\s+array\b/i, "absent outcome spoiler"],
  [/\bdoes\s+not\s+exist\b/i, "absent outcome spoiler"],
  [/\btarget\s+is\s+absent\b|\bmissing\s+from\s+the\s+array\b/i, "absent outcome spoiler"],
];

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildNumberPattern(n: number): RegExp {
  const esc = escapeRegex(String(n));
  return n < 0 ? new RegExp(`(?<!\\d)${esc}\\b`) : new RegExp(`\\b${esc}\\b`);
}

function resolveProblem(problem?: ActiveProblem): { array: readonly number[]; target: number } {
  if (problem && Array.isArray(problem.array) && problem.array.length > 0) {
    return { array: problem.array, target: problem.target };
  }
  return { array: PRACTICE_ARRAY, target: TARGET };
}

function checkHint(text: string, level: 1 | 2, problem?: ActiveProblem): GuardResult {
  const { array, target } = resolveProblem(problem);
  const trace = computeTrace(array, target);
  const violations: string[] = [];

  // 1) Final outcome / index spoiler
  if (trace.found && trace.index !== null) {
    const idx = trace.index;
    const finalPatterns: [RegExp, string][] = [
      [new RegExp(`\\bindex\\s*${idx}\\b`, "i"), `final index ${idx}`],
      [new RegExp(`\\ba\\s*\\[\\s*${idx}\\s*\\]`, "i"), `a[${idx}]`],
      [new RegExp(`\\bposition\\s*${idx}\\b`, "i"), `position ${idx}`],
      [new RegExp(`\\bfound\\s+at\\s+(index\\s+)?${idx}\\b`, "i"), `found at ${idx}`],
      [new RegExp(`\\banswer\\s+is\\s+${idx}\\b`, "i"), `answer is ${idx}`],
    ];
    for (const [re, label] of finalPatterns) {
      if (re.test(text)) violations.push(label);
    }
  } else {
    for (const [re, label] of ABSENT_SPOILER_PATTERNS) {
      if (re.test(text)) violations.push(label);
    }
  }

  // 2) Full mid sequence spoiler (for traces with >= 2 steps)
  const mids = trace.steps.map((s) => s.mid);
  if (mids.length >= 2) {
    const sep = "\\s*[,;、.>\\-–—→]+\\s*";
    const seqRe = new RegExp(mids.map((m) => String(m)).join(sep));
    if (seqRe.test(text)) {
      violations.push(`full mid sequence ${mids.join(",")}`);
    }
  }

  // 3) Inspection count spoiler
  const count = trace.midCount;
  if (new RegExp(`\\b${count}\\s*(middles?|middle\\s+elements?|iterations?|comparisons?|steps?|checks?)\\b`, "i").test(text)) {
    violations.push(`count ${count}`);
  }
  const countWord = NUMBER_WORDS[count];
  if (countWord && new RegExp(`\\b${countWord}\\s+(middles?|middle\\s+elements?|iterations?|comparisons?|steps?)\\b`, "i").test(text)) {
    violations.push(`count ${countWord}`);
  }

  // 4) Hidden standalone numbers (mids, final index, count) — skip 0/1 from bare digit check unless explicit mid/index
  const hiddenNums = new Set<number>([
    ...mids,
    ...(trace.index !== null ? [trace.index] : []),
    count,
  ]);
  for (const n of hiddenNums) {
    if (n === target) continue; // target is part of the problem statement
    if (n >= 2) {
      if (buildNumberPattern(n).test(text)) violations.push(`leaky number ${n}`);
    } else {
      if (new RegExp(`\\b(mid|index|position)\\s*(is|=|:)?\\s*${n}\\b`, "i").test(text)) {
        violations.push(`leaky number ${n}`);
      }
    }
  }

  // 5) Hidden array values (except the target)
  const hiddenValues = array.filter((v) => v !== target);
  for (const v of hiddenValues) {
    if (Math.abs(v) <= 1) {
      // Only flag 0/-1/1 when explicitly referenced as an array value so prose isn't falsely rejected
      if (new RegExp(`\\b(value|element|a\\[\\d+\\])\\s*(is|=|:)?\\s*${escapeRegex(String(v))}\\b`, "i").test(text)) {
        violations.push(`array value ${v}`);
      }
    } else if (buildNumberPattern(v).test(text)) {
      violations.push(`array value ${v}`);
    }
  }

  if (/\bthe\s+answer\b|\bsolution\s+is\b/i.test(text)) violations.push("answer phrasing");

  // 6) Level cap: Hint 1 must not contain Hint 2 content
  if (level === 1) {
    for (const [re, label] of HINT2_ONLY_PATTERNS) {
      if (re.test(text)) violations.push(`hint2-only content (${label})`);
    }
  }

  return fail(violations);
}

/** Guard for hints. `level` is 1 or 2. */
export function guardHint(text: string, level: 1 | 2, problem?: ActiveProblem): GuardResult {
  if (!text || !text.trim()) return fail(["empty message"]);
  return checkHint(text, level, problem);
}

/** Guard for the single neutral clarifying question: no clue of any kind. */
export function guardClarification(text: string, problem?: ActiveProblem): GuardResult {
  if (!text || !text.trim()) return fail(["empty message"]);
  const { array } = resolveProblem(problem);
  const violations: string[] = [];
  if (/\d/.test(text)) violations.push("contains digits");
  for (const v of array) {
    if (buildNumberPattern(v).test(text)) violations.push(`array value ${v}`);
  }
  for (const word of FORBIDDEN_CLARIFICATION_WORDS) {
    const re = new RegExp(`\\b${word}\\b`, "i");
    if (re.test(text)) violations.push(`forbidden word "${word}"`);
  }
  if (!text.trim().endsWith("?")) violations.push("not a question");
  return fail(violations);
}

/** Convenience: guard any tutor text according to its action. */
export function guardTutorText(action: string, text: string, problem?: ActiveProblem): GuardResult {
  if (action === "clarify") return guardClarification(text, problem);
  if (action === "hint1") return guardHint(text, 1, problem);
  if (action === "hint2") return guardHint(text, 2, problem);
  if (!text.trim()) return fail(["empty message"]);
  return ok;
}
