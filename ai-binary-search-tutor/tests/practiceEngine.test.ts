import { describe, expect, it } from "vitest";
import {
  createPracticeSession,
  requestPracticeHint,
  revealPracticeSolution,
  submitPracticeStep,
} from "../src/engine/practiceEngine";
import { DEFAULT_PROBLEM, PROBLEM_BANK } from "../src/shared/problems";

describe("practiceEngine (Interactive Step-by-Step Practice Mode)", () => {
  it("completes the classic problem in 3 perfect steps -> Demonstrated Understanding", () => {
    let s = createPracticeSession(DEFAULT_PROBLEM);
    expect(s.status).toBe("active");

    // Iter 1: low=0, high=8, mid=4 (23 < 31 -> go_right)
    s = submitPracticeStep(s, { low: 0, high: 8, mid: 4, decision: "go_right" });
    expect(s.lastFeedback?.ok).toBe(true);
    expect(s.completedSteps.length).toBe(1);
    expect(s.knownLow).toBe(5);
    expect(s.knownHigh).toBe(8);

    // Iter 2: low=5, high=8, mid=6 (38 > 31 -> go_left)
    s = submitPracticeStep(s, { low: 5, high: 8, mid: 6, decision: "go_left" });
    expect(s.lastFeedback?.ok).toBe(true);
    expect(s.knownLow).toBe(5);
    expect(s.knownHigh).toBe(5);

    // Iter 3: low=5, high=5, mid=5 (31 == 31 -> found)
    s = submitPracticeStep(s, { low: 5, high: 5, mid: 5, decision: "found" });
    expect(s.lastFeedback?.ok).toBe(true);
    expect(s.status).toBe("complete");
    expect(s.label).toBe("Demonstrated Understanding");
    expect(s.mistakes).toBe(0);
  });

  it("detects 1-based indexing mistake (low=1, high=9) as off_by_one", () => {
    let s = createPracticeSession(DEFAULT_PROBLEM);
    s = submitPracticeStep(s, { low: 1, high: 9, mid: 5, decision: "go_right" });
    expect(s.lastFeedback?.ok).toBe(false);
    expect(s.lastFeedback?.misconceptionTag).toBe("off_by_one");
    expect(s.lastFeedback?.fieldErrors.low).toMatch(/zero-indexed/i);
    expect(s.lastFeedback?.fieldErrors.high).toMatch(/n - 1/i);
    expect(s.stepIndex).toBe(0); // did not advance
  });

  it("detects ceil rounding and value-vs-index confusion in mid", () => {
    let s = createPracticeSession(DEFAULT_PROBLEM);
    // Confusing value 23 with index 4
    s = submitPracticeStep(s, { low: 0, high: 8, mid: 23, decision: "go_right" });
    expect(s.lastFeedback?.ok).toBe(false);
    expect(s.lastFeedback?.misconceptionTag).toBe("wrong_mid");
    expect(s.lastFeedback?.fieldErrors.mid).toMatch(/value.*index/i);

    // Move to iter 2 (low=5, high=8 -> floor is 6, ceil is 7)
    s = submitPracticeStep(s, { low: 0, high: 8, mid: 4, decision: "go_right" });
    s = submitPracticeStep(s, { low: 5, high: 8, mid: 7, decision: "go_left" });
    expect(s.lastFeedback?.ok).toBe(false);
    expect(s.lastFeedback?.fieldErrors.mid).toMatch(/floor/i);
  });

  it("detects setting low = mid instead of low = mid + 1 (infinite loop warning)", () => {
    let s = createPracticeSession(DEFAULT_PROBLEM);
    s = submitPracticeStep(s, { low: 0, high: 8, mid: 4, decision: "go_right" });
    s = submitPracticeStep(s, { low: 4, high: 8, mid: 6, decision: "go_left" });
    expect(s.lastFeedback?.ok).toBe(false);
    expect(s.lastFeedback?.misconceptionTag).toBe("wrong_update");
    expect(s.lastFeedback?.fieldErrors.low).toMatch(/mid \+ 1/i);
  });

  it("detects wrong comparison direction when bounds and mid are right", () => {
    let s = createPracticeSession(DEFAULT_PROBLEM);
    s = submitPracticeStep(s, { low: 0, high: 8, mid: 4, decision: "go_left" });
    expect(s.lastFeedback?.ok).toBe(false);
    expect(s.lastFeedback?.fieldErrors.decision).toBeTruthy();
  });

  it("supports absent-target problems with explicit low > high termination verification", () => {
    const absentProblem = PROBLEM_BANK.find((p) => p.id === "absent-20")!;
    let s = createPracticeSession(absentProblem);
    // Trace for target 20 in [3,8,12,17,23,31,38,42,56]:
    // iter 1: [0..8] mid 4 (23 > 20 -> go_left) -> [0..3]
    // iter 2: [0..3] mid 1 (8 < 20 -> go_right) -> [2..3]
    // iter 3: [2..3] mid 2 (12 < 20 -> go_right) -> [3..3]
    // iter 4: [3..3] mid 3 (17 < 20 -> go_right) -> low=4, high=3 -> terminate!
    s = submitPracticeStep(s, { low: 0, high: 8, mid: 4, decision: "go_left" });
    s = submitPracticeStep(s, { low: 0, high: 3, mid: 1, decision: "go_right" });
    s = submitPracticeStep(s, { low: 2, high: 3, mid: 2, decision: "go_right" });
    s = submitPracticeStep(s, { low: 3, high: 3, mid: 3, decision: "go_right" });

    expect(s.status).toBe("active");
    expect(s.awaitingTermination).toBe(true);

    // Wrong crossed bounds rejected
    const bad = submitPracticeStep(s, { low: 3, high: 3, decision: "not_found" });
    expect(bad.lastFeedback?.ok).toBe(false);
    expect(bad.status).toBe("active");

    // Exact crossed bounds accepted -> complete
    s = submitPracticeStep(s, { low: 4, high: 3, decision: "not_found" });
    expect(s.lastFeedback?.ok).toBe(true);
    expect(s.status).toBe("complete");
    expect(s.label).toBe("Demonstrated Understanding");
  });

  it("caps hints at 2 and awards Developing when solved after a hint", () => {
    let s = createPracticeSession(DEFAULT_PROBLEM);
    const h1 = requestPracticeHint(s);
    s = h1.session;
    expect(s.hintsUsed).toBe(1);
    expect(h1.hint).not.toMatch(/index\s*5/);

    const h2 = requestPracticeHint(s);
    s = h2.session;
    expect(s.hintsUsed).toBe(2);

    const h3 = requestPracticeHint(s);
    expect(h3.session.hintsUsed).toBe(2); // capped at 2

    // Solve cleanly after hints -> Developing
    s = submitPracticeStep(s, { low: 0, high: 8, mid: 4, decision: "go_right" });
    s = submitPracticeStep(s, { low: 5, high: 8, mid: 6, decision: "go_left" });
    s = submitPracticeStep(s, { low: 5, high: 5, mid: 5, decision: "found" });
    expect(s.status).toBe("complete");
    expect(s.label).toBe("Developing");
  });

  it("revealPracticeSolution completes the session with Getting Started", () => {
    let s = createPracticeSession(DEFAULT_PROBLEM);
    s = revealPracticeSolution(s);
    expect(s.status).toBe("complete");
    expect(s.solutionRevealed).toBe(true);
    expect(s.label).toBe("Getting Started");
  });
});
