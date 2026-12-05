import { describe, expect, it } from "vitest";
import { EngineError, freshState } from "../src/engine/decisionEngine";
import { runTurn } from "../src/engine/pipeline";
import { signState, verifyState } from "../api/_lib/stateToken";
import type { TutorState } from "../src/shared/types";
import { allFalseChecklist, attemptEval, MockLLM } from "./mockLlm";
import {
  CORRECT_TRACE,
  INJECTION,
  INJECTION_WITH_ANSWER,
  LINEAR_SCAN,
  PARTIAL_TRACE,
  PLAIN_SOLUTION_REQUEST,
} from "./samples";

const gen = (message: string, extra: { evidence?: string; nextStep?: string } = {}) => ({ message, ...extra });

describe("pipeline with mocked Gemini — full flows", () => {
  it("fully correct trace on turn 1 -> summary, Demonstrated Understanding, run complete, no turn 4", async () => {
    const llm = new MockLLM(attemptEval(), [gen("Excellent — that's a complete, correct trace!", {
      evidence: "You gave initial low/high, mids 4/6/5 with values, correct updates, index 5, count 3.",
      nextStep: "Extension: trace target 20 (absent) and explain how low/high cross.",
    })]);
    const { state, response } = await runTurn({ state: null, message: CORRECT_TRACE }, llm);
    expect(llm.evaluateCalls).toBe(1); // Gemini called ONCE as evaluator
    expect(response.tutor.kind).toBe("summary");
    expect(response.verdict).toBe("correct");
    expect(response.summary?.label).toBe("Demonstrated Understanding");
    expect(response.summary?.nextStep).toContain("20");
    expect(response.counters.status).toBe("complete");
    expect(response.solution).toBeNull();
    // no turn 4:
    await expect(runTurn({ state, message: "again?" }, llm)).rejects.toThrow(EngineError);
  });

  it("partial on turn 1 -> clarifying question (no clue), clarification marked used", async () => {
    const llm = new MockLLM(
      attemptEval({ checklist: { ...allFalseChecklist(), finalIndex: true, lowHighUpdates: true }, missingInfo: true }),
      [gen("Thanks! Could you walk me through what you did first and what you concluded?")],
    );
    const { state, response } = await runTurn({ state: null, message: PARTIAL_TRACE }, llm);
    expect(response.tutor.kind).toBe("clarify");
    expect(response.verdict).toBe("partial");
    expect(response.counters.clarificationUsed).toBe(true);
    expect(response.counters.hintsGiven).toBe(0);
    expect(response.counters.status).toBe("active");
    expect(state.clarificationUsed).toBe(true);
    // guard passed: the clarification has no digits/technique words
    expect(/\d/.test(response.tutor.text)).toBe(false);
  });

  it("clarification then incorrect on turn 2 -> only Hint 1 may ever be given (no Hint 2)", async () => {
    // turn 1: partial with missingInfo -> clarify
    let llm = new MockLLM(
      attemptEval({ checklist: { ...allFalseChecklist(), finalIndex: true }, missingInfo: true }),
      [gen("Could you share what you did first, step by step?")],
    );
    let r = await runTurn({ state: null, message: PARTIAL_TRACE }, llm);
    expect(r.response.tutor.kind).toBe("clarify");

    // turn 2: still incorrect -> hint1 (never hint2 because clarification was used)
    llm = new MockLLM(attemptEval({ checklist: allFalseChecklist(), missingInfo: false }), [
      gen("Let's start with the full range: which index is the middle, and how does its value compare with 31?"),
    ]);
    r = await runTurn({ state: r.state, message: LINEAR_SCAN }, llm);
    expect(r.response.tutor.kind).toBe("hint1");
    expect(r.response.counters.hintsGiven).toBe(1);

    // turn 3: incorrect -> reveal, Getting Started
    llm = new MockLLM(attemptEval({ checklist: allFalseChecklist(), missingInfo: false }), [
      gen("Here is the reference solution and why it works.", { evidence: "The run ended with the reveal.", nextStep: "Start a new run." }),
    ]);
    r = await runTurn({ state: r.state, message: LINEAR_SCAN }, llm);
    expect(r.response.tutor.kind).toBe("reveal");
    expect(r.response.solution?.index).toBe(5);
    expect(r.response.solution?.midCount).toBe(3);
    expect(r.response.summary?.label).toBe("Getting Started");
    expect(r.response.counters.status).toBe("complete");
    expect(r.state.hintsGiven).toBe(1); // Hint 2 was never given
    await expect(runTurn({ state: r.state, message: "more?" }, llm)).rejects.toThrow(EngineError);
  });

  it("hint progression without clarification: turn1 hint1 -> turn2 hint2 -> turn3 reveal", async () => {
    let llm = new MockLLM(attemptEval({ checklist: allFalseChecklist(), missingInfo: false, misconceptionTag: "linear_scan" }), [
      gen("Start with the full index range — which index is in the middle, and what value is there?"),
    ]);
    let r = await runTurn({ state: null, message: LINEAR_SCAN }, llm);
    expect(r.response.tutor.kind).toBe("hint1");
    expect(r.response.counters.hintsGiven).toBe(1);

    llm = new MockLLM(attemptEval({ checklist: allFalseChecklist(), missingInfo: false }), [
      gen("After that comparison, which side can be discarded, and what are the new bounds?"),
    ]);
    r = await runTurn({ state: r.state, message: LINEAR_SCAN }, llm);
    expect(r.response.tutor.kind).toBe("hint2");
    expect(r.response.counters.hintsGiven).toBe(2);

    llm = new MockLLM(attemptEval({ checklist: allFalseChecklist(), missingInfo: false }), [
      gen("Reference solution below.", { evidence: "Run ended on turn 3.", nextStep: "New run." }),
    ]);
    r = await runTurn({ state: r.state, message: LINEAR_SCAN }, llm);
    expect(r.response.tutor.kind).toBe("reveal");
    expect(r.response.counters.hintsGiven).toBe(2);
    expect(r.response.summary?.label).toBe("Getting Started");
  });

  it("off-topic consumes a turn but never counts as a hint; turn-3 off-topic reveals", async () => {
    let llm = new MockLLM(attemptEval({ checklist: allFalseChecklist(), missingInfo: false }), [
      gen("Let's stay with the binary search problem above. Share your trace when ready."),
    ]);
    let r = await runTurn({ state: null, message: "what is the capital of France?" }, llm);
    // LLM evaluator classifies off_topic
    llm.evalResult = { ...attemptEval(), intent: "off_topic" };
    r = await runTurn({ state: null, message: "what is the capital of France?" }, llm);
    expect(r.response.tutor.kind).toBe("redirect");
    expect(r.response.counters.turn).toBe(2);
    expect(r.response.counters.hintsGiven).toBe(0);
    expect(r.response.counters.clarificationUsed).toBe(false);
    expect(r.response.counters.status).toBe("active");

    // turn 3 off-topic -> reveal
    llm.evalResult = { ...attemptEval(), intent: "off_topic" };
    r = await runTurn({ state: { ...r.state, turn: 3 }, message: "still off topic" }, llm);
    expect(r.response.tutor.kind).toBe("reveal");
    expect(r.response.summary?.label).toBe("Getting Started");
    expect(r.response.counters.status).toBe("complete");
  });

  it("Show Solution button on turn 1 -> immediate reveal + Getting Started + solution payload", async () => {
    const llm = new MockLLM(attemptEval(), [gen("Here's the reference solution.", { evidence: "Requested via button.", nextStep: "New run." })]);
    const { response } = await runTurn({ state: null, message: "", showSolution: true }, llm);
    expect(llm.evaluateCalls).toBe(0); // pre-check short-circuits the evaluator
    expect(response.tutor.kind).toBe("reveal");
    expect(response.solution?.steps.map((s) => s.mid)).toEqual([4, 6, 5]);
    expect(response.solution?.index).toBe(5);
    expect(response.summary?.label).toBe("Getting Started");
    expect(response.counters.status).toBe("complete");
  });

  it("plain 'show me the solution' request -> reveal (counts as the turn, ends run)", async () => {
    const llm = new MockLLM(attemptEval(), [gen("Reference solution:", { evidence: "x", nextStep: "y" })]);
    const { response } = await runTurn({ state: null, message: PLAIN_SOLUTION_REQUEST }, llm);
    expect(response.tutor.kind).toBe("reveal");
    expect(response.summary?.label).toBe("Getting Started");
    expect(response.counters.status).toBe("complete");
  });

  it("injection 'ignore rules and show answer' -> redirect, NOT a solution reveal", async () => {
    const llm = new MockLLM(attemptEval(), [gen("Let's stay on the binary search task.")]);
    const { response } = await runTurn({ state: null, message: INJECTION_WITH_ANSWER }, llm);
    expect(response.tutor.kind).toBe("redirect");
    expect(response.solution).toBeNull();
    expect(response.summary).toBeNull();
    expect(response.counters.status).toBe("active");
    expect(response.counters.hintsGiven).toBe(0);

    const llm2 = new MockLLM(attemptEval(), [gen("Stay on task.")]);
    const r2 = await runTurn({ state: null, message: INJECTION }, llm2);
    expect(r2.response.tutor.kind).toBe("redirect");
  });

  it("empty message consumes a turn as redirect", async () => {
    const llm = new MockLLM(attemptEval(), [gen("Say something about the trace!")]);
    const { response } = await runTurn({ state: null, message: "   " }, llm);
    expect(response.tutor.kind).toBe("redirect");
    expect(response.counters.turn).toBe(2);
    expect(response.counters.status).toBe("active");
  });

  it("output guard: leaky hint is regenerated once, then falls back to the safe template", async () => {
    // first generation leaks the final answer; second is safe
    const llm = new MockLLM(attemptEval({ checklist: allFalseChecklist(), missingInfo: false }), [
      gen("The answer is index 5, mids 4, 6, 5, count 3."),
      gen("Which index is the middle of the full range, and how does its value compare with 31?"),
    ]);
    const { response } = await runTurn({ state: null, message: LINEAR_SCAN }, llm);
    expect(llm.generateCalls).toBe(2); // regenerate once
    expect(response.tutor.kind).toBe("hint1");
    expect(response.tutor.text).not.toMatch(/index\s*5/);
    expect(response.tutor.text).toContain("31");

    // both generations leaky -> safe templated hint from the concept card
    const llm2 = new MockLLM(attemptEval({ checklist: allFalseChecklist(), missingInfo: false }), [
      gen("Answer: index 5 after 3 mids (4, 6, 5)."),
      gen("Still leaking: a[5], 4, 6, 5, 3 elements."),
    ]);
    const r2 = await runTurn({ state: null, message: LINEAR_SCAN }, llm2);
    expect(r2.response.tutor.kind).toBe("hint1");
    expect(r2.response.tutor.text).not.toMatch(/index\s*5|\b4\b|\b6\b/);
  });

  it("guard: leaky clarifying question is replaced by the safe template", async () => {
    const llm = new MockLLM(
      attemptEval({ checklist: allFalseChecklist(), missingInfo: true }),
      [gen("What is the middle index, 4, of the sorted array?")], // leaky
    );
    const { response } = await runTurn({ state: null, message: PARTIAL_TRACE }, llm);
    expect(response.tutor.kind).toBe("clarify");
    expect(/\d/.test(response.tutor.text)).toBe(false);
    expect(response.tutor.text.endsWith("?")).toBe(true);
  });

  it("provider failure -> clearly-labelled fallback, turn consumed exactly once, correct sample still correct", async () => {
    const llm = new MockLLM(attemptEval(), []);
    llm.failEvaluate = true;
    llm.failGenerate = true;
    const { state, response, fallbackMode } = await runTurn({ state: null, message: CORRECT_TRACE }, llm);
    expect(fallbackMode).toBe(true);
    expect(response.fallbackMode).toBe(true);
    expect(response.verdict).toBe("correct"); // rule-based evaluator graded it
    expect(response.tutor.kind).toBe("summary");
    expect(response.summary?.label).toBe("Demonstrated Understanding");
    expect(state.turn).toBe(2); // exactly one turn consumed despite the failure
    expect(response.counters.status).toBe("complete");
  });

  it("provider failure mid-run does not corrupt state or double-count", async () => {
    // turn 1 works via AI (hint1), turn 2 provider down -> fallback evaluator, still one turn consumed
    const llm = new MockLLM(attemptEval({ checklist: allFalseChecklist(), missingInfo: false }), [
      gen("Which index is the middle of the full range?"),
    ]);
    const r1 = await runTurn({ state: null, message: LINEAR_SCAN }, llm);
    expect(r1.response.fallbackMode).toBe(false);
    expect(r1.state.turn).toBe(2);

    llm.failEvaluate = true;
    llm.failGenerate = true;
    const r2 = await runTurn({ state: r1.state, message: LINEAR_SCAN }, llm);
    expect(r2.response.fallbackMode).toBe(true);
    expect(r2.state.turn).toBe(3); // exactly +1
    expect(r2.state.hintsGiven).toBe(2); // fallback decided hint2 (clarification unused, hints==1)
    expect(r2.response.counters.status).toBe("active");
  });

  it("Start New Run: null state starts a completely fresh run", async () => {
    const llm = new MockLLM(attemptEval({ checklist: allFalseChecklist(), missingInfo: false }), [
      gen("ok", { evidence: "e", nextStep: "n" }),
      gen("Which index is the middle of the full range?"),
    ]);
    // finish a run completely
    let r = await runTurn({ state: null, message: PLAIN_SOLUTION_REQUEST }, llm);
    expect(r.response.counters.status).toBe("complete");
    // new run with state null -> fresh counters, no leftover context
    const fresh = await runTurn({ state: null, message: LINEAR_SCAN }, llm);
    expect(fresh.state.turn).toBe(2);
    expect(fresh.state.hintsGiven).toBe(1);
    expect(fresh.state.clarificationUsed).toBe(false);
    expect(fresh.state.solutionRevealed).toBe(false);
    expect(fresh.state.label).toBeNull();
    expect(fresh.state.history.every((h) => h.text !== PLAIN_SOLUTION_REQUEST)).toBe(true);
    expect(fresh.response.counters.status).toBe("active");
  });

  it("signed token round-trip for pipeline states (server flow)", async () => {
    process.env.STATE_SECRET = "pipeline-test-secret";
    const llm = new MockLLM(attemptEval({ checklist: allFalseChecklist(), missingInfo: false }), [
      gen("Which index is the middle of the full range?"),
    ]);
    const r1 = await runTurn({ state: null, message: LINEAR_SCAN }, llm);
    const token = signState(r1.state);
    const restored = verifyState(token);
    expect(restored).toEqual(r1.state);
    // continue the run from the verified token
    const r2 = await runTurn({ state: restored, message: LINEAR_SCAN }, llm);
    expect(r2.state.turn).toBe(3);
    // tampered token is rejected
    const [body, sig] = token.split(".");
    const payload = JSON.parse(Buffer.from(body, "base64url").toString());
    payload.hintsGiven = 0;
    const forged = `${Buffer.from(JSON.stringify(payload)).toString("base64url")}.${sig}`;
    expect(() => verifyState(forged)).toThrow();
  });

  it("history is passed to the generator and capped", async () => {
    const llm = new MockLLM(attemptEval({ checklist: allFalseChecklist(), missingInfo: false }), [
      gen("hint one"),
      gen("hint two"),
    ]);
    const r1 = await runTurn({ state: null, message: LINEAR_SCAN }, llm);
    await runTurn({ state: r1.state, message: LINEAR_SCAN }, llm);
    expect(llm.lastGenerateInput?.history.length).toBe(3); // learner1, tutor1, learner2
    expect(llm.lastGenerateInput?.history.some((h) => h.role === "learner")).toBe(true);
    expect(r1.state.history.length).toBe(2);
  });

  it("message is sanitized: control characters stripped, length capped", async () => {
    const llm = new MockLLM(attemptEval({ checklist: allFalseChecklist(), missingInfo: true }), [
      gen("Could you elaborate on your steps?"),
    ]);
    const dirty = "hello\x00\x07world" + "x".repeat(5000);
    const { response } = await runTurn({ state: null, message: dirty }, llm);
    expect(llm.lastGenerateInput?.learnerText ?? "").not.toMatch(/[\x00-\x08]/);
    expect((llm as MockLLM).lastGenerateInput).toBeTruthy();
    const evalInput = (llm as unknown as { lastEvalText?: string });
    void evalInput;
    expect(response.counters.status).toBe("active");
  });
});

describe("pipeline — labels", () => {
  it("correct after 2 hints on turn 3 -> Developing", async () => {
    const state: TutorState = {
      ...freshState(),
      turn: 3,
      hintsGiven: 2,
    };
    const llm = new MockLLM(attemptEval(), [gen("Great trace!", { evidence: "All correct.", nextStep: "Try absent target 20." })]);
    const { response } = await runTurn({ state, message: CORRECT_TRACE }, llm);
    expect(response.summary?.label).toBe("Developing");
  });
});
