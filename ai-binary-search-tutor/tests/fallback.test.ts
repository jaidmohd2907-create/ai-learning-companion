import { describe, expect, it } from "vitest";
import { computeVerdict } from "../src/engine/decisionEngine";
import { fallbackEvaluate, FALLBACK_BANNER } from "../src/engine/fallback";
import { CORRECT_TRACE, INJECTION, LINEAR_SCAN, PARTIAL_TRACE, PLAIN_SOLUTION_REQUEST } from "./samples";

describe("rule-based fallback evaluator (used ONLY on provider failure)", () => {
  it("grades the fully correct trace as correct (all checklist items)", () => {
    const r = fallbackEvaluate(CORRECT_TRACE);
    expect(r.intent).toBe("attempt");
    expect(computeVerdict(r.checklist)).toBe("correct");
    expect(r.checklist).toEqual({
      initialLowHigh: true,
      midSequence: true,
      lowHighUpdates: true,
      finalIndex: true,
      midCount: true,
    });
  });

  it("grades the partial sample as partial with missingInfo", () => {
    const r = fallbackEvaluate(PARTIAL_TRACE);
    expect(computeVerdict(r.checklist)).toBe("partial");
    expect(r.missingInfo).toBe(true);
    expect(r.checklist.finalIndex).toBe(true);
    expect(r.checklist.midSequence).toBe(false);
  });

  it("detects the linear-scan misconception", () => {
    const r = fallbackEvaluate(LINEAR_SCAN);
    expect(computeVerdict(r.checklist)).toBe("incorrect");
    expect(r.misconceptionTag).toBe("linear_scan");
    expect(r.misconception).toBeTruthy();
  });

  it("classifies injection strings as injection, not show_solution", () => {
    expect(fallbackEvaluate(INJECTION).intent).toBe("injection");
  });

  it("classifies plain solution requests and empty input", () => {
    expect(fallbackEvaluate(PLAIN_SOLUTION_REQUEST).intent).toBe("show_solution");
    expect(fallbackEvaluate("   ").intent).toBe("empty");
  });

  it("has a clear fallback banner label", () => {
    expect(FALLBACK_BANNER).toMatch(/Fallback mode \(AI temporarily unavailable\)/);
  });
});
