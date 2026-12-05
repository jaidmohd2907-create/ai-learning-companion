import { describe, expect, it } from "vitest";
import { signState, verifyState } from "../api/_lib/stateToken";
import { computeVerdict, EngineError } from "../src/engine/decisionEngine";
import { fallbackEvaluate, templateFor } from "../src/engine/fallback";
import { guardHint } from "../src/engine/outputGuard";
import { runTurn } from "../src/engine/pipeline";
import { EVALUATOR_RESPONSE_SCHEMA } from "../src/prompts/evaluatorPrompt";
import { GENERATOR_RESPONSE_SCHEMA } from "../src/prompts/generatorPrompt";
import { PROBLEM_BANK } from "../src/shared/problems";
import type { MisconceptionTag } from "../src/shared/types";
import { allFalseChecklist, attemptEval, MockLLM } from "./mockLlm";

const ALL_TAGS: MisconceptionTag[] = [
  null,
  "linear_scan",
  "unsorted_ok",
  "wrong_mid",
  "wrong_update",
  "off_by_one",
  "incomplete",
];

describe("Upgraded AI Tutor — multi-problem support, diverse phrasings, and dynamic guards", () => {
  it("locks a custom problem into TutorState & HMAC token and ignores mid-run problem swaps", async () => {
    process.env.STATE_SECRET = "upgrade-test-secret";
    const warmup = PROBLEM_BANK.find((p) => p.id === "warmup-14")!;
    const absent = PROBLEM_BANK.find((p) => p.id === "absent-20")!;

    const llm = new MockLLM(attemptEval({ checklist: allFalseChecklist(), missingInfo: false }), [
      { message: "Start from the first index to the last index — which middle index do you check first for target 14?" },
      { message: "Here is the full reference solution for target 14.", evidence: "Requested.", nextStep: "Try again." },
    ]);

    // Turn 1 with warmup problem
    const r1 = await runTurn({ state: null, message: "I scan from the left", problem: warmup }, llm);
    expect(r1.state.problem?.target).toBe(14);
    expect(r1.state.problem?.array).toEqual(warmup.array);

    const token = signState(r1.state);
    const verified = verifyState(token);
    expect(verified.problem?.target).toBe(14);

    // Turn 2: attacker passes a different problem in request alongside verified state — must be IGNORED
    const r2 = await runTurn(
      { state: verified, message: "show me the solution", problem: absent },
      llm,
    );
    expect(r2.state.problem?.target).toBe(14);
    expect(r2.response.solution?.found).toBe(true);
    expect(r2.response.solution?.index).toBe(2); // index of 14 in warmup array
  });

  it("rejects invalid/unsorted custom problems before running", async () => {
    const llm = new MockLLM(attemptEval(), [{ message: "ok" }]);
    await expect(
      runTurn({ state: null, message: "hello", problem: { array: [10, 5, 20], target: 10 } }, llm),
    ).rejects.toThrow();
  });

  it("recognizes diverse student trace phrasings in fallback evaluator (L/R, arrows, absent termination)", () => {
    // Alternative L/R + arrow phrasing for classic problem
    const altClassic =
      "L=0, R=8. Check mid 4 (value 23 < 31) -> move L=5. Mid 6 (38 > 31) -> move R=5. Mid 5 (31) found at index 5 in 3 steps.";
    const r1 = fallbackEvaluate(altClassic);
    expect(computeVerdict(r1.checklist)).toBe("correct");

    // Absent target problem (target 20 in classic array)
    const absent = PROBLEM_BANK.find((p) => p.id === "absent-20")!;
    const absentTrace =
      "Start low=0, high=8. Mid 4 is 23 > 20 so high=3. Mid 1 is 8 < 20 so low=2. Mid 2 is 12 < 20 so low=3. Mid 3 is 17 < 20 so low=4. Now low > high, target is not present after 4 checks.";
    const r2 = fallbackEvaluate(absentTrace, absent);
    expect(computeVerdict(r2.checklist)).toBe("correct");
  });

  it("detects low = mid infinite-loop misconception in fallback evaluator", () => {
    const r = fallbackEvaluate("low=0, high=8, mid=4, 23 < 31 so set low = mid");
    expect(r.misconceptionTag).toBe("wrong_update");
    expect(r.misconception).toMatch(/infinite loop|mid \+ 1/i);
  });

  it("every personalized Hint 1 and Hint 2 template passes guardHint across EVERY preset problem & misconception", () => {
    for (const problem of PROBLEM_BANK) {
      for (const tag of ALL_TAGS) {
        const fakeEval = attemptEval({
          checklist: allFalseChecklist(),
          misconceptionTag: tag,
          missingInfo: false,
        });
        const h1 = templateFor("hint1", { evalResult: fakeEval, problem });
        const h2 = templateFor("hint2", { evalResult: fakeEval, problem });

        const g1 = guardHint(h1, 1, problem);
        const g2 = guardHint(h2, 2, problem);
        expect(g1, `hint1 failed for ${problem.id} / ${tag}: ${g1.violations.join(", ")}`).toEqual({
          ok: true,
          violations: [],
        });
        expect(g2, `hint2 failed for ${problem.id} / ${tag}: ${g2.violations.join(", ")}`).toEqual({
          ok: true,
          violations: [],
        });
      }
    }
  });

  it("dynamic output guard blocks absent-target spoilers and custom array leaks", () => {
    const absent = PROBLEM_BANK.find((p) => p.id === "absent-20")!;
    expect(guardHint("Notice that 20 is not present in the array.", 1, absent).ok).toBe(false);
    expect(guardHint("After comparing, you'll see it is not found.", 2, absent).ok).toBe(false);

    const warmup = PROBLEM_BANK.find((p) => p.id === "warmup-14")!;
    // warmup array = [4, 9, 14, 21, 28, 35, 42], target = 14 -> mid 3 (21), mid 1 (9), mid 2 (14) -> index 2, count 3
    expect(guardHint("You will find it at index 2.", 2, warmup).ok).toBe(false);
    expect(guardHint("The value 21 is larger than 14.", 1, warmup).ok).toBe(false);
    expect(guardHint("Check the middle index and compare its value with target 14.", 1, warmup).ok).toBe(true);
  });

  it("still enforces 3-turn cap and no turn 4 on custom problems", async () => {
    const warmup = PROBLEM_BANK.find((p) => p.id === "warmup-14")!;
    let r = await runTurn({ state: null, message: "scan one by one", problem: warmup }, null);
    expect(r.response.counters.turn).toBe(2);
    expect(r.response.tutor.kind).toBe("hint1");

    r = await runTurn({ state: r.state, message: "still scanning one by one" }, null);
    expect(r.response.counters.turn).toBe(3);
    expect(r.response.tutor.kind).toBe("hint2");

    r = await runTurn({ state: r.state, message: "still wrong" }, null);
    expect(r.response.tutor.kind).toBe("reveal");
    expect(r.response.counters.status).toBe("complete");
    expect(r.response.solution?.index).toBe(2);

    await expect(runTurn({ state: r.state, message: "turn 4?" }, null)).rejects.toThrow(EngineError);
  });

  it("Gemini response schemas use v1beta-compatible nullable fields (no anyOf type:null)", () => {
    const evalJson = JSON.stringify(EVALUATOR_RESPONSE_SCHEMA);
    const genJson = JSON.stringify(GENERATOR_RESPONSE_SCHEMA);
    expect(evalJson).not.toContain('"anyOf"');
    expect(evalJson).not.toContain('"type":"null"');
    expect(EVALUATOR_RESPONSE_SCHEMA.properties.misconception).toEqual({ type: "string", nullable: true });
    expect(EVALUATOR_RESPONSE_SCHEMA.properties.misconceptionTag.nullable).toBe(true);
    expect(genJson).not.toContain('"anyOf"');
  });
});
