import { describe, expect, it } from "vitest";
import { CONCEPT_CARD, PRACTICE_ARRAY, TARGET } from "../src/shared/conceptCard";
import { computeTrace } from "../src/shared/trace";

describe("computeTrace", () => {
  it("matches the reference trace from the concept card for the practice problem", () => {
    const result = computeTrace(PRACTICE_ARRAY, TARGET);
    expect(result.steps).toEqual(CONCEPT_CARD.referenceTrace);
    expect(result.found).toBe(true);
    expect(result.index).toBe(CONCEPT_CARD.referenceFinal.index); // 5
    expect(result.midCount).toBe(CONCEPT_CARD.referenceFinal.midCount); // 3
  });

  it("reference card values are the documented ones", () => {
    expect(CONCEPT_CARD.referenceFinal).toEqual({ index: 5, midCount: 3 });
    expect(CONCEPT_CARD.referenceTrace.map((s) => s.mid)).toEqual([4, 6, 5]);
    expect(CONCEPT_CARD.referenceTrace.map((s) => s.midValue)).toEqual([23, 38, 31]);
  });

  it("handles a target that is absent (low passes high)", () => {
    const result = computeTrace(PRACTICE_ARRAY, 20);
    expect(result.found).toBe(false);
    expect(result.index).toBeNull();
    // 20: mid 4 (23>20, high=3), mid 1 (8<20, low=2), mid 2 (12<20, low=3), mid 3 (17<20, low=4) -> low>high
    expect(result.midCount).toBe(4);
    expect(result.steps.map((s) => s.mid)).toEqual([4, 1, 2, 3]);
    expect(result.steps.every((s) => s.low <= s.high)).toBe(true);
  });

  it("finds the first and last elements", () => {
    expect(computeTrace(PRACTICE_ARRAY, 3).index).toBe(0);
    expect(computeTrace(PRACTICE_ARRAY, 56).index).toBe(8);
    expect(computeTrace(PRACTICE_ARRAY, 3).midCount).toBe(1 + 2); // mid 4, mid 1, mid 0
  });

  it("works on tiny arrays", () => {
    expect(computeTrace([5], 5)).toMatchObject({ found: true, index: 0, midCount: 1 });
    expect(computeTrace([5], 7).found).toBe(false);
    expect(computeTrace([1, 2], 2)).toMatchObject({ found: true, index: 1, midCount: 2 }); // mid 0 then mid 1
    expect(computeTrace([1, 2], 0).found).toBe(false);
  });

  it("mid is floor((low+high)/2) even when low+high is odd", () => {
    // array of 4, target at index 0: low=0,high=3 -> mid=1; then high=0 -> mid=0
    const r = computeTrace([10, 20, 30, 40], 10);
    expect(r.steps.map((s) => s.mid)).toEqual([1, 0]);
  });
});
