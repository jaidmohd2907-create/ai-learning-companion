// ============================================================================
// Pure Interactive Practice Mode engine.
// Lets students step through any Binary Search problem by entering Low, High,
// Mid (and the comparison decision), validates every step, detects specific
// misconceptions, gives actionable feedback without spoiling, and tracks
// completion / hints / understanding label.
// ============================================================================
import { MAX_HINTS } from "../shared/conceptCard";
import type { PracticeProblem } from "../shared/problems";
import { computeTrace, type TraceResult, type TraceStep } from "../shared/trace";
import type { Label, MisconceptionTag } from "../shared/types";

export type StepDecision = "found" | "go_right" | "go_left" | "not_found";

export interface PracticeStepInput {
  low: number;
  high: number;
  mid?: number | null;
  decision: StepDecision;
}

export interface PracticeFeedback {
  ok: boolean;
  headline: string;
  details: string[];
  fieldErrors: {
    low?: string;
    high?: string;
    mid?: string;
    decision?: string;
  };
  misconceptionTag: MisconceptionTag;
}

export interface PracticeSession {
  problem: PracticeProblem;
  trace: TraceResult;
  /** 0-based index into trace.steps. Equals trace.steps.length when awaiting absent termination or complete. */
  stepIndex: number;
  /** True after the final iteration of an absent-target search, asking learner to confirm low > high. */
  awaitingTermination: boolean;
  completedSteps: TraceStep[];
  /** Current known active bounds for UI display (updated only after validated steps). */
  knownLow: number;
  knownHigh: number;
  attempts: number;
  mistakes: number;
  hintsUsed: number;
  maxHints: number;
  solutionRevealed: boolean;
  status: "active" | "complete";
  label: Label | null;
  lastFeedback: PracticeFeedback | null;
  observedMisconceptions: Exclude<MisconceptionTag, null>[];
}

export function createPracticeSession(problem: PracticeProblem): PracticeSession {
  const trace = computeTrace(problem.array, problem.target);
  return {
    problem,
    trace,
    stepIndex: 0,
    awaitingTermination: false,
    completedSteps: [],
    knownLow: 0,
    knownHigh: problem.array.length - 1,
    attempts: 0,
    mistakes: 0,
    hintsUsed: 0,
    maxHints: MAX_HINTS,
    solutionRevealed: false,
    status: "active",
    label: null,
    lastFeedback: null,
    observedMisconceptions: [],
  };
}

function expectedDecisionForStep(step: TraceStep, target: number): StepDecision {
  if (step.midValue === target) return "found";
  return step.midValue < target ? "go_right" : "go_left";
}

function finalCrossedBounds(trace: TraceResult, arrayLength: number): { low: number; high: number } {
  const last = trace.steps[trace.steps.length - 1];
  if (!last) return { low: 0, high: arrayLength - 1 };
  // Reconstruct the update performed after the last step
  if (last.decision.includes("low = mid + 1")) {
    return { low: last.mid + 1, high: last.high };
  }
  return { low: last.low, high: last.mid - 1 };
}

export function computePracticeLabel(session: Pick<PracticeSession, "mistakes" | "hintsUsed" | "solutionRevealed" | "status">): Label {
  if (session.solutionRevealed || session.status !== "complete") return "Getting Started";
  if (session.hintsUsed === 0 && session.mistakes === 0) return "Demonstrated Understanding";
  return "Developing";
}

/** Validate a student's step submission and advance the session if valid. */
export function submitPracticeStep(
  session: PracticeSession,
  input: PracticeStepInput,
): PracticeSession {
  if (session.status === "complete") return session;

  const { array, target } = session.problem;
  const n = array.length;
  const attempts = session.attempts + 1;

  // ---- Termination verification for absent target (low > high) ----
  if (session.awaitingTermination) {
    const expected = finalCrossedBounds(session.trace, n);
    const fieldErrors: PracticeFeedback["fieldErrors"] = {};
    const details: string[] = [];
    let tag: MisconceptionTag = null;

    if (!Number.isInteger(input.low) || input.low !== expected.low) {
      fieldErrors.low = "Check how low updated after the previous comparison.";
      details.push(
        input.low === session.completedSteps[session.completedSteps.length - 1]?.mid
          ? "Remember: low must advance to mid + 1 (not mid), since mid was already checked."
          : "Re-check the new low boundary after discarding the previous half.",
      );
      tag = "wrong_update";
    }
    if (!Number.isInteger(input.high) || input.high !== expected.high) {
      fieldErrors.high = "Check how high updated after the previous comparison.";
      details.push(
        input.high === session.completedSteps[session.completedSteps.length - 1]?.mid
          ? "Remember: high must move to mid - 1 (not mid), since mid was already checked."
          : "Re-check the new high boundary after discarding the previous half.",
      );
      tag = tag ?? "wrong_update";
    }
    if (input.decision !== "not_found") {
      fieldErrors.decision = "When low > high, the remaining search range is empty.";
      details.push("Once low crosses past high (low > high), the while loop terminates and the target is not present.");
      tag = tag ?? "off_by_one";
    }

    if (details.length > 0) {
      const observed =
        tag && !session.observedMisconceptions.includes(tag)
          ? [...session.observedMisconceptions, tag]
          : session.observedMisconceptions;
      return {
        ...session,
        attempts,
        mistakes: session.mistakes + 1,
        observedMisconceptions: observed,
        lastFeedback: {
          ok: false,
          headline: "Almost there — check the termination bounds",
          details,
          fieldErrors,
          misconceptionTag: tag,
        },
      };
    }

    const doneSession: PracticeSession = {
      ...session,
      attempts,
      awaitingTermination: false,
      knownLow: expected.low,
      knownHigh: expected.high,
      status: "complete",
      lastFeedback: {
        ok: true,
        headline: `Correct! Termination confirmed (low = ${expected.low} > high = ${expected.high})`,
        details: [
          `Because low (${expected.low}) > high (${expected.high}), the search range is empty and ${target} is confirmed absent after ${session.trace.midCount} middle check${session.trace.midCount === 1 ? "" : "s"}.`,
        ],
        fieldErrors: {},
        misconceptionTag: null,
      },
    };
    return { ...doneSession, label: computePracticeLabel(doneSession) };
  }

  // ---- Standard iteration validation (low, high, mid, decision) ----
  const expected = session.trace.steps[session.stepIndex];
  const prevStep = session.stepIndex > 0 ? session.trace.steps[session.stepIndex - 1] : null;
  const expectedDecision = expectedDecisionForStep(expected, target);

  const fieldErrors: PracticeFeedback["fieldErrors"] = {};
  const details: string[] = [];
  let tag: MisconceptionTag = null;

  // 1) Validate Low
  if (!Number.isInteger(input.low) || input.low !== expected.low) {
    if (session.stepIndex === 0 && input.low === 1) {
      fieldErrors.low = "Arrays are zero-indexed — start at index 0.";
      details.push("Low starts at 0 in zero-indexed arrays (not 1).");
      tag = "off_by_one";
    } else if (prevStep && input.low === prevStep.mid && expected.low === prevStep.mid + 1) {
      fieldErrors.low = "Exclude the already-checked mid (use mid + 1).";
      details.push(
        "Setting low = mid instead of low = mid + 1 leaves mid inside the range and can cause an infinite loop when the range shrinks to 1–2 elements.",
      );
      tag = "wrong_update";
    } else if (session.stepIndex === 0) {
      fieldErrors.low = "Initial low should be the very first index of the array.";
      details.push("Before any comparison, low starts at the first index of the array.");
      tag = "off_by_one";
    } else {
      fieldErrors.low = "Check whether low should stay the same or move to mid + 1.";
      details.push(
        "After comparing a[mid] with the target, only move low (to mid + 1) when a[mid] < target; otherwise keep low unchanged.",
      );
      tag = "wrong_update";
    }
  }

  // 2) Validate High
  if (!Number.isInteger(input.high) || input.high !== expected.high) {
    if (session.stepIndex === 0 && input.high === n) {
      fieldErrors.high = `Zero-indexed arrays end at n - 1 (not n = ${n}).`;
      details.push(`Because indexing starts at 0, the last valid index of an ${n}-element array is n - 1.`);
      tag = tag ?? "off_by_one";
    } else if (prevStep && input.high === prevStep.mid && expected.high === prevStep.mid - 1) {
      fieldErrors.high = "Exclude the already-checked mid (use mid - 1).";
      details.push(
        "Setting high = mid instead of high = mid - 1 re-includes an element we already ruled out and risks an infinite loop.",
      );
      tag = tag ?? "wrong_update";
    } else if (session.stepIndex === 0) {
      fieldErrors.high = "Initial high should be the last valid index (n - 1).";
      details.push("Before any comparison, high starts at the last index of the array (n - 1).");
      tag = tag ?? "off_by_one";
    } else {
      fieldErrors.high = "Check whether high should stay the same or move to mid - 1.";
      details.push(
        "After comparing a[mid] with the target, only move high (to mid - 1) when a[mid] > target; otherwise keep high unchanged.",
      );
      tag = tag ?? "wrong_update";
    }
  }

  // 3) Validate Mid (only evaluate specific mid misconceptions clearly when low & high are provided)
  if (input.mid === null || input.mid === undefined || !Number.isInteger(input.mid)) {
    fieldErrors.mid = "Enter an integer index for mid.";
    details.push("Compute mid = floor((low + high) / 2).");
    tag = tag ?? "wrong_mid";
  } else if (input.mid !== expected.mid) {
    const ceilMid = Math.ceil((expected.low + expected.high) / 2);
    const halfSpan = Math.floor((expected.high - expected.low) / 2);
    if (input.mid === expected.midValue) {
      fieldErrors.mid = "That's the element's value — enter its index instead.";
      details.push("Mid is an array index (position), not the value stored at that index.");
      tag = tag ?? "wrong_mid";
    } else if (input.low === expected.low && input.high === expected.high && input.mid === ceilMid && ceilMid !== expected.mid) {
      fieldErrors.mid = "Round down with floor(), not up with ceil().";
      details.push("Binary Search uses integer floor division: mid = floor((low + high) / 2).");
      tag = tag ?? "wrong_mid";
    } else if (input.low === expected.low && input.high === expected.high && input.mid === halfSpan && expected.low > 0) {
      fieldErrors.mid = "Don't forget to include low in the midpoint formula.";
      details.push("Compute floor((low + high) / 2) — taking half the width alone forgets the offset low.");
      tag = tag ?? "wrong_mid";
    } else if (input.low === expected.low && input.high === expected.high) {
      fieldErrors.mid = "Recompute floor((low + high) / 2) using your low and high.";
      details.push("Double-check mid = floor((low + high) / 2) for the active [low, high] range.");
      tag = tag ?? "wrong_mid";
    } else {
      fieldErrors.mid = "Once low and high are right, compute mid = floor((low + high) / 2).";
      tag = tag ?? "wrong_mid";
    }
  }

  // 4) Validate Decision (only blame decision when mid wasn't already wrong, OR if decision itself is wrong against expected)
  if (input.decision !== expectedDecision) {
    if (input.decision === "not_found") {
      fieldErrors.decision = "Don't stop yet — low <= high still holds, so there are elements left to check.";
      details.push("Only declare 'not present' when low > high.");
      tag = tag ?? "off_by_one";
    } else if (input.low === expected.low && input.high === expected.high && input.mid === expected.mid) {
      if (expectedDecision === "found") {
        fieldErrors.decision = `Compare a[${expected.mid}] = ${expected.midValue} with target ${target}.`;
        details.push(`Look closely at a[${expected.mid}]: it already matches the target!`);
      } else if (expectedDecision === "go_right") {
        fieldErrors.decision = `Since a[${expected.mid}] = ${expected.midValue} < ${target}, which half can still hold ${target}?`;
        details.push(
          `In an ascending sorted array, when a[mid] < target, everything at or left of mid is too small — move low = mid + 1 to search the right half.`,
        );
      } else {
        fieldErrors.decision = `Since a[${expected.mid}] = ${expected.midValue} > ${target}, which half can still hold ${target}?`;
        details.push(
          `In an ascending sorted array, when a[mid] > target, everything at or right of mid is too large — move high = mid - 1 to search the left half.`,
        );
      }
      tag = tag ?? "wrong_update";
    } else {
      fieldErrors.decision = "Check the comparison between a[mid] and the target after fixing the bounds.";
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    const observed =
      tag && !session.observedMisconceptions.includes(tag)
        ? [...session.observedMisconceptions, tag]
        : session.observedMisconceptions;
    return {
      ...session,
      attempts,
      mistakes: session.mistakes + 1,
      observedMisconceptions: observed,
      lastFeedback: {
        ok: false,
        headline: `Not quite yet on Iteration ${expected.iter}`,
        details: details.length > 0 ? details : ["Review low, high, mid, and the comparison with the target."],
        fieldErrors,
        misconceptionTag: tag,
      },
    };
  }

  // ---- Step is completely correct! Advance state ----
  const completedSteps = [...session.completedSteps, expected];
  const nextStepIndex = session.stepIndex + 1;

  if (expectedDecision === "found") {
    const done: PracticeSession = {
      ...session,
      attempts,
      stepIndex: nextStepIndex,
      completedSteps,
      knownLow: expected.low,
      knownHigh: expected.high,
      status: "complete",
      lastFeedback: {
        ok: true,
        headline: `Spot on! Target ${target} found at index ${expected.mid}`,
        details: [
          `Iteration ${expected.iter}: low=${expected.low}, high=${expected.high}, mid=${expected.mid}, a[${expected.mid}]=${expected.midValue} == ${target}. Completed in ${completedSteps.length} middle check${completedSteps.length === 1 ? "" : "s"}!`,
        ],
        fieldErrors: {},
        misconceptionTag: null,
      },
    };
    return { ...done, label: computePracticeLabel(done) };
  }

  const nextLow = expectedDecision === "go_right" ? expected.mid + 1 : expected.low;
  const nextHigh = expectedDecision === "go_left" ? expected.mid - 1 : expected.high;
  const isNowAbsent = nextStepIndex >= session.trace.steps.length && !session.trace.found;

  return {
    ...session,
    attempts,
    stepIndex: nextStepIndex,
    awaitingTermination: isNowAbsent,
    completedSteps,
    knownLow: nextLow,
    knownHigh: nextHigh,
    lastFeedback: {
      ok: true,
      headline: isNowAbsent
        ? `Great step! Iteration ${expected.iter} verified — now check the loop condition`
        : `Great step! Iteration ${expected.iter} verified`,
      details: [
        isNowAbsent
          ? `${expected.decision}. Notice what just happened to low and high — verify the final bounds to terminate the search.`
          : `${expected.decision}. Search range shrunk to [${nextLow}..${nextHigh}] (${nextHigh - nextLow + 1} element${nextHigh - nextLow + 1 === 1 ? "" : "s"} left).`,
      ],
      fieldErrors: {},
      misconceptionTag: null,
    },
  };
}

/** Provide a gentle, non-spoiling hint (max 2 per practice session). */
export function requestPracticeHint(session: PracticeSession): { session: PracticeSession; hint: string } {
  if (session.status === "complete") {
    return { session, hint: "This practice problem is already complete!" };
  }
  if (session.hintsUsed >= session.maxHints) {
    return {
      session,
      hint: "You have used both hints for this problem. Try one more step, or click Reveal Solution to inspect the full trace.",
    };
  }

  const hintsUsed = session.hintsUsed + 1;
  let hint: string;

  if (session.awaitingTermination) {
    hint =
      hintsUsed === 1
        ? "Apply the last update rule (low = mid + 1 or high = mid - 1) and compare the new low against high — does low <= high still hold?"
        : "When low becomes strictly greater than high, there are zero elements left in the range, so Binary Search terminates with 'Not Present'.";
  } else if (session.stepIndex === 0) {
    hint =
      hintsUsed === 1
        ? "Start with the entire zero-indexed array: low is the first index and high is the last index (length minus one). Then compute mid = floor((low + high) / 2)."
        : "After finding mid, look at the value sitting at a[mid] and compare it to the target: if a[mid] < target move low right; if a[mid] > target move high left.";
  } else {
    hint =
      hintsUsed === 1
        ? "Keep whichever boundary didn't move from the last iteration, and shift the other boundary just past the previous mid (mid + 1 or mid - 1)."
        : "With your updated active window [low..high], recompute mid = floor((low + high) / 2) — always rounding down — and compare a[mid] against the target.";
  }

  return {
    session: { ...session, hintsUsed },
    hint,
  };
}

/** Reveal the full reference solution and end the practice session (Getting Started). */
export function revealPracticeSolution(session: PracticeSession): PracticeSession {
  if (session.status === "complete") return session;
  return {
    ...session,
    solutionRevealed: true,
    status: "complete",
    awaitingTermination: false,
    label: "Getting Started",
    lastFeedback: {
      ok: false,
      headline: "Reference solution revealed",
      details: [
        "Review how low, high, and mid moved in the table below, then try generating a fresh problem to practice independently.",
      ],
      fieldErrors: {},
      misconceptionTag: null,
    },
  };
}
