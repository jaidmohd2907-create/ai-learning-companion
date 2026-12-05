// ============================================================================
// Deterministic decision engine (pure function — heavily unit-tested).
// Decides the tutor action and the next state from the current state + intent.
// Flow rules are enforced HERE in code, not only in the prompt.
// ============================================================================
import { MAX_HINTS, MAX_TURNS } from "../shared/conceptCard";
import type {
  Action,
  Checklist,
  EvalResult,
  Intent,
  Label,
  TutorState,
  Verdict,
} from "../shared/types";

export class EngineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EngineError";
  }
}

export interface EngineInput {
  state: TutorState;
  intent: Intent;
  eval: EvalResult | null; // required when intent === "attempt"
  showSolution: boolean; // "Show Solution" button flag
}

export interface EngineOutput {
  action: Action;
  verdict: Verdict | null;
  label: Label | null;
  newState: TutorState;
  revealSolution: boolean;
}

/** Verdict computed in code: correct only if ALL checklist items are true. */
export function computeVerdict(checklist: Checklist): Verdict {
  const values = Object.values(checklist);
  if (values.every(Boolean)) return "correct";
  if (values.some(Boolean)) return "partial";
  return "incorrect";
}

/**
 * Understanding label computed in code (never by the LLM).
 * - solution revealed (button, plain request, or Turn-3 fail) -> "Getting Started"
 * - correct with 0 hints -> "Demonstrated Understanding"
 * - correct after >= 1 hint -> "Developing"
 * A clarification does NOT lower the level.
 */
export function computeLabel(args: {
  correct: boolean;
  hintsGiven: number;
  solutionRevealed: boolean;
}): Label {
  if (args.solutionRevealed || !args.correct) return "Getting Started";
  return args.hintsGiven === 0 ? "Demonstrated Understanding" : "Developing";
}

export function freshState(): TutorState {
  return {
    turn: 1,
    hintsGiven: 0,
    clarificationUsed: false,
    status: "active",
    solutionRevealed: false,
    label: null,
    history: [],
  };
}

function appendHistory(history: TutorState["history"], entry: TutorState["history"][number]) {
  return [...history, entry].slice(-12);
}

export function decide(input: EngineInput): EngineOutput {
  const { state } = input;
  if (state.status === "complete" || state.turn > MAX_TURNS) {
    throw new EngineError("Run already complete — no further turns allowed.");
  }
  const turn = state.turn;

  const finish = (
    action: Action,
    patch: Partial<Pick<TutorState, "hintsGiven" | "clarificationUsed" | "status" | "solutionRevealed" | "label">> & {
      verdict?: Verdict | null;
      revealSolution?: boolean;
    },
  ): EngineOutput => {
    const newState: TutorState = {
      turn: turn + 1,
      hintsGiven: patch.hintsGiven ?? state.hintsGiven,
      clarificationUsed: patch.clarificationUsed ?? state.clarificationUsed,
      status: patch.status ?? "active",
      solutionRevealed: patch.solutionRevealed ?? state.solutionRevealed,
      label: patch.label !== undefined ? patch.label : state.label,
      history: state.history,
      ...(state.problem ? { problem: state.problem } : {}),
    };
    return {
      action,
      verdict: patch.verdict ?? null,
      label: newState.label,
      newState,
      revealSolution: patch.revealSolution ?? false,
    };
  };

  const isNonAttempt = (i: Intent) => i === "off_topic" || i === "injection" || i === "empty";

  // 1) Show-solution (button flag or plain request) -> reveal immediately, ends the run.
  if (input.showSolution || input.intent === "show_solution") {
    return finish("reveal", {
      status: "complete",
      solutionRevealed: true,
      label: "Getting Started",
      revealSolution: true,
    });
  }

  // 2) Off-topic / injection / empty -> brief redirect, consumes a turn, never a hint.
  //    On Turn 3 this still goes to "reveal".
  if (isNonAttempt(input.intent)) {
    if (turn >= MAX_TURNS) {
      return finish("reveal", {
        status: "complete",
        solutionRevealed: true,
        label: "Getting Started",
        verdict: "incorrect",
        revealSolution: true,
      });
    }
    return finish("redirect", { verdict: "incorrect" });
  }

  // 3) Attempt -> grade in code.
  const evalResult = input.eval;
  if (!evalResult) throw new EngineError("Evaluator result missing for an attempt.");
  const verdict = computeVerdict(evalResult.checklist);

  if (verdict === "correct") {
    const label = computeLabel({ correct: true, hintsGiven: state.hintsGiven, solutionRevealed: false });
    return finish("summary", { status: "complete", label, verdict });
  }

  // Partial counts as incorrect for flow.
  if (turn === 1) {
    if (evalResult.missingInfo && !state.clarificationUsed) {
      return finish("clarify", { clarificationUsed: true, verdict });
    }
    return finish("hint1", { hintsGiven: Math.max(state.hintsGiven, 1), verdict });
  }

  if (turn === 2) {
    if (state.clarificationUsed) {
      // Only Hint 1 may ever be given in the run after a clarification — no Hint 2.
      return finish("hint1", { hintsGiven: Math.max(state.hintsGiven, 1), verdict });
    }
    if (state.hintsGiven >= 1) {
      return finish("hint2", { hintsGiven: Math.min(state.hintsGiven + 1, MAX_HINTS), verdict });
    }
    return finish("hint1", { hintsGiven: 1, verdict });
  }

  // 4) Turn 3 incorrect or non-attempt -> reveal reference solution + summary.
  return finish("reveal", {
    status: "complete",
    solutionRevealed: true,
    label: "Getting Started",
    verdict,
    revealSolution: true,
  });
}

export { appendHistory, MAX_TURNS, MAX_HINTS };
