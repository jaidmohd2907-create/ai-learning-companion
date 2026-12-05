import { describe, expect, it } from "vitest";
import { CONCEPT_CARD } from "../src/shared/conceptCard";
import { guardClarification, guardHint, guardTutorText } from "../src/engine/outputGuard";

describe("output guard — hints must not leak the final answer", () => {
  it("rejects the final index", () => {
    expect(guardHint("So the answer is index 5.", 1).ok).toBe(false);
    expect(guardHint("a[5] contains the target", 2).ok).toBe(false);
    expect(guardHint("found at 5", 1).ok).toBe(false);
  });

  it("rejects the full mid sequence", () => {
    const r = guardHint("The mid sequence is 4, 6, 5.", 2);
    expect(r.ok).toBe(false);
    expect(r.violations.join(" ")).toContain("sequence");
  });

  it("rejects the count of 3", () => {
    expect(guardHint("You inspect 3 middle elements in total.", 1).ok).toBe(false);
    expect(guardHint("it takes three iterations", 2).ok).toBe(false);
  });

  it("rejects leaky standalone numbers and array values", () => {
    expect(guardHint("start at mid 4", 1).ok).toBe(false);
    expect(guardHint("the value 23 is too small", 2).ok).toBe(false);
  });

  it("allows the target 31 (part of the problem statement)", () => {
    expect(guardHint("compare it with the target 31", 1).ok).toBe(true);
  });

  it("hint 1 must not contain hint-2-level content", () => {
    expect(guardHint(CONCEPT_CARD.texts.hint2, 1).ok).toBe(false); // discard / new low-high
    expect(guardHint(CONCEPT_CARD.texts.hint1, 1).ok).toBe(true);
    expect(guardHint(CONCEPT_CARD.texts.hint2, 2).ok).toBe(true);
  });

  it("rejects empty messages", () => {
    expect(guardHint("   ", 1).ok).toBe(false);
  });
});

describe("output guard — clarifying question must contain no clue", () => {
  it("rejects digits, array values and technique words", () => {
    expect(guardClarification("What is the middle index, 4?").ok).toBe(false);
    expect(guardClarification("Since the array is sorted, which half do you keep?").ok).toBe(false);
    expect(guardClarification("How do you compute mid = (low+high)/2?").ok).toBe(false);
    expect(guardClarification("Is the value 23 bigger than the target?").ok).toBe(false);
  });

  it("accepts the canonical neutral clarification", () => {
    expect(guardClarification(CONCEPT_CARD.texts.clarification).ok).toBe(true);
  });

  it("requires a question mark", () => {
    expect(guardClarification("Tell me more about your steps").ok).toBe(false);
  });
});

describe("guardTutorText dispatch", () => {
  it("applies the right guard per action", () => {
    expect(guardTutorText("clarify", "which half? sorted?").ok).toBe(false);
    expect(guardTutorText("hint1", "the answer is index 5").ok).toBe(false);
    expect(guardTutorText("hint2", "mid sequence 4, 6, 5").ok).toBe(false);
    expect(guardTutorText("redirect", "anything is fine here").ok).toBe(true);
    expect(guardTutorText("reveal", "index 5 is allowed in a reveal").ok).toBe(true);
    expect(guardTutorText("summary", "").ok).toBe(false);
  });
});
