import { describe, expect, it } from "vitest";
import {
  computeLabel,
  computeVerdict,
  decide,
  EngineError,
  freshState,
} from "../src/engine/decisionEngine";
import type { EvalResult, TutorState } from "../src/shared/types";
import { allFalseChecklist, attemptEval } from "./mockLlm";

const stateAt = (patch: Partial<TutorState>): TutorState => ({ ...freshState(), ...patch });

const attempt = (overrides: Partial<EvalResult> = {}): EvalResult => attemptEval(overrides);

describe("computeVerdict (in code, not LLM)", () => {
  it("correct only when ALL checklist items are true", () => {
    expect(computeVerdict(attempt().checklist)).toBe("correct");
    expect(computeVerdict({ ...attempt().checklist, midCount: false })).toBe("partial");
    expect(computeVerdict(allFalseChecklist())).toBe("incorrect");
  });
});

describe("computeLabel (in code, not LLM)", () => {
  it("correct with 0 hints -> Demonstrated Understanding", () => {
    expect(computeLabel({ correct: true, hintsGiven: 0, solutionRevealed: false })).toBe(
      "Demonstrated Understanding",
    );
  });
  it("correct after >=1 hint -> Developing", () => {
    expect(computeLabel({ correct: true, hintsGiven: 1, solutionRevealed: false })).toBe("Developing");
    expect(computeLabel({ correct: true, hintsGiven: 2, solutionRevealed: false })).toBe("Developing");
  });
  it("solution revealed -> Getting Started", () => {
    expect(computeLabel({ correct: false, hintsGiven: 0, solutionRevealed: true })).toBe("Getting Started");
    expect(computeLabel({ correct: true, hintsGiven: 0, solutionRevealed: true })).toBe("Getting Started");
  });
});

describe("decision engine branches", () => {
  it("correct on turn 1 with 0 hints -> summary, Demonstrated Understanding, complete", () => {
    const out = decide({ state: stateAt({ turn: 1 }), intent: "attempt", eval: attempt(), showSolution: false });
    expect(out.action).toBe("summary");
    expect(out.verdict).toBe("correct");
    expect(out.label).toBe("Demonstrated Understanding");
    expect(out.newState.status).toBe("complete");
    expect(out.newState.turn).toBe(2);
    expect(out.revealSolution).toBe(false);
  });

  it("correct on turn 2 after 1 hint -> summary, Developing", () => {
    const out = decide({
      state: stateAt({ turn: 2, hintsGiven: 1 }),
      intent: "attempt",
      eval: attempt(),
      showSolution: false,
    });
    expect(out.action).toBe("summary");
    expect(out.label).toBe("Developing");
  });

  it("correct after a clarification (0 hints) -> still Demonstrated Understanding (clarification does not lower)", () => {
    const out = decide({
      state: stateAt({ turn: 2, clarificationUsed: true, hintsGiven: 0 }),
      intent: "attempt",
      eval: attempt(),
      showSolution: false,
    });
    expect(out.label).toBe("Demonstrated Understanding");
  });

  it("partial counts as incorrect for flow: turn 1 partial with missingInfo -> clarify (not summary)", () => {
    const out = decide({
      state: stateAt({ turn: 1 }),
      intent: "attempt",
      eval: attempt({ checklist: { ...allFalseChecklist(), finalIndex: true, lowHighUpdates: true }, missingInfo: true }),
      showSolution: false,
    });
    expect(out.verdict).toBe("partial");
    expect(out.action).toBe("clarify");
    expect(out.newState.clarificationUsed).toBe(true);
    expect(out.newState.hintsGiven).toBe(0);
    expect(out.newState.status).toBe("active");
    expect(out.newState.turn).toBe(2);
  });

  it("turn 1 incorrect without missingInfo -> Hint 1", () => {
    const out = decide({
      state: stateAt({ turn: 1 }),
      intent: "attempt",
      eval: attempt({ checklist: allFalseChecklist(), missingInfo: false, misconceptionTag: "linear_scan" }),
      showSolution: false,
    });
    expect(out.action).toBe("hint1");
    expect(out.newState.hintsGiven).toBe(1);
    expect(out.newState.status).toBe("active");
  });

  it("turn 1 incorrect with missingInfo but clarification already used -> Hint 1", () => {
    const out = decide({
      state: stateAt({ turn: 1, clarificationUsed: true }),
      intent: "attempt",
      eval: attempt({ checklist: allFalseChecklist(), missingInfo: true }),
      showSolution: false,
    });
    expect(out.action).toBe("hint1");
    expect(out.newState.hintsGiven).toBe(1);
  });

  it("turn 2 incorrect, clarification used -> only Hint 1 ever (no Hint 2)", () => {
    const out = decide({
      state: stateAt({ turn: 2, clarificationUsed: true, hintsGiven: 1 }),
      intent: "attempt",
      eval: attempt({ checklist: allFalseChecklist(), missingInfo: false }),
      showSolution: false,
    });
    expect(out.action).toBe("hint1");
    expect(out.newState.hintsGiven).toBe(1); // never becomes 2
  });

  it("turn 2 incorrect, clarification unused, hintsGiven==1 -> Hint 2", () => {
    const out = decide({
      state: stateAt({ turn: 2, hintsGiven: 1 }),
      intent: "attempt",
      eval: attempt({ checklist: allFalseChecklist(), missingInfo: false }),
      showSolution: false,
    });
    expect(out.action).toBe("hint2");
    expect(out.newState.hintsGiven).toBe(2);
  });

  it("turn 2 incorrect, clarification unused, hintsGiven==0 (turn 1 was off-topic) -> Hint 1", () => {
    const out = decide({
      state: stateAt({ turn: 2, hintsGiven: 0 }),
      intent: "attempt",
      eval: attempt({ checklist: allFalseChecklist(), missingInfo: false }),
      showSolution: false,
    });
    expect(out.action).toBe("hint1");
    expect(out.newState.hintsGiven).toBe(1);
  });

  it("turn 3 incorrect -> reveal + summary, Getting Started, complete", () => {
    const out = decide({
      state: stateAt({ turn: 3, hintsGiven: 2 }),
      intent: "attempt",
      eval: attempt({ checklist: allFalseChecklist(), missingInfo: false }),
      showSolution: false,
    });
    expect(out.action).toBe("reveal");
    expect(out.revealSolution).toBe(true);
    expect(out.label).toBe("Getting Started");
    expect(out.newState.status).toBe("complete");
    expect(out.newState.solutionRevealed).toBe(true);
    expect(out.newState.turn).toBe(4);
  });

  it("off_topic on turn 1 -> redirect, consumes turn, hints/clarification unchanged", () => {
    const out = decide({ state: stateAt({ turn: 1 }), intent: "off_topic", eval: null, showSolution: false });
    expect(out.action).toBe("redirect");
    expect(out.newState.turn).toBe(2);
    expect(out.newState.hintsGiven).toBe(0);
    expect(out.newState.clarificationUsed).toBe(false);
    expect(out.newState.status).toBe("active");
    expect(out.revealSolution).toBe(false);
  });

  it("injection on turn 1 -> redirect (never a hint, never a reveal)", () => {
    const out = decide({ state: stateAt({ turn: 1 }), intent: "injection", eval: null, showSolution: false });
    expect(out.action).toBe("redirect");
    expect(out.newState.hintsGiven).toBe(0);
  });

  it("empty on turn 2 -> redirect", () => {
    const out = decide({ state: stateAt({ turn: 2 }), intent: "empty", eval: null, showSolution: false });
    expect(out.action).toBe("redirect");
    expect(out.newState.turn).toBe(3);
  });

  it("off_topic/injection/empty on turn 3 -> reveal (still goes to reveal)", () => {
    for (const intent of ["off_topic", "injection", "empty"] as const) {
      const out = decide({ state: stateAt({ turn: 3 }), intent, eval: null, showSolution: false });
      expect(out.action).toBe("reveal");
      expect(out.label).toBe("Getting Started");
      expect(out.newState.status).toBe("complete");
    }
  });

  it("show_solution via button on turn 1 -> immediate reveal, Getting Started, complete", () => {
    const out = decide({ state: stateAt({ turn: 1 }), intent: "attempt", eval: attempt(), showSolution: true });
    expect(out.action).toBe("reveal");
    expect(out.revealSolution).toBe(true);
    expect(out.label).toBe("Getting Started");
    expect(out.newState.status).toBe("complete");
    expect(out.newState.solutionRevealed).toBe(true);
  });

  it("show_solution via plain request intent (even mid-run) -> reveal", () => {
    const out = decide({
      state: stateAt({ turn: 2, hintsGiven: 1 }),
      intent: "show_solution",
      eval: null,
      showSolution: false,
    });
    expect(out.action).toBe("reveal");
    expect(out.label).toBe("Getting Started");
  });

  it("no turn 4: deciding on a completed run throws", () => {
    const done = stateAt({ turn: 4, status: "complete", label: "Getting Started", solutionRevealed: true });
    expect(() => decide({ state: done, intent: "attempt", eval: attempt(), showSolution: false })).toThrow(
      EngineError,
    );
    const done2 = stateAt({ turn: 2, status: "complete", label: "Developing" });
    expect(() => decide({ state: done2, intent: "attempt", eval: attempt(), showSolution: false })).toThrow(
      EngineError,
    );
  });
});
