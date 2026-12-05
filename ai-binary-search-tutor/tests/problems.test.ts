import { describe, expect, it } from "vitest";
import { PRACTICE_ARRAY, TARGET } from "../src/shared/conceptCard";
import {
  DEFAULT_PROBLEM,
  generateBinarySearchProblem,
  isSameProblem,
  isValidProblem,
  MAX_ARRAY_LENGTH,
  MIN_ARRAY_LENGTH,
  PROBLEM_BANK,
} from "../src/shared/problems";
import { ActiveProblemSchema } from "../src/engine/schemas";
import { computeTrace } from "../src/shared/trace";

function seededRng(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

describe("PROBLEM_BANK & DEFAULT_PROBLEM", () => {
  it("DEFAULT_PROBLEM matches the canonical Concept Card array and target", () => {
    expect(DEFAULT_PROBLEM.array).toEqual([...PRACTICE_ARRAY]);
    expect(DEFAULT_PROBLEM.target).toBe(TARGET);
    expect(PROBLEM_BANK[0]).toEqual(DEFAULT_PROBLEM);
  });

  it("every curated problem obeys Concept Card invariants (strictly ascending, distinct, schema-valid)", () => {
    expect(PROBLEM_BANK.length).toBeGreaterThanOrEqual(5);
    for (const p of PROBLEM_BANK) {
      expect(isValidProblem(p)).toBe(true);
      expect(ActiveProblemSchema.safeParse(p).success).toBe(true);
    }
  });

  it("includes both present and absent target presets", () => {
    const hasFound = PROBLEM_BANK.some((p) => computeTrace(p.array, p.target).found);
    const hasAbsent = PROBLEM_BANK.some((p) => !computeTrace(p.array, p.target).found);
    expect(hasFound).toBe(true);
    expect(hasAbsent).toBe(true);
  });
});

describe("isValidProblem & ActiveProblemSchema", () => {
  it("rejects unsorted arrays, duplicates, too short, too long, and non-integers", () => {
    expect(isValidProblem({ array: [10, 5, 20], target: 10 })).toBe(false);
    expect(isValidProblem({ array: [2, 4, 4, 8], target: 4 })).toBe(false);
    expect(isValidProblem({ array: [1, 2], target: 1 })).toBe(false);
    expect(isValidProblem({ array: Array.from({ length: 16 }, (_, i) => i), target: 5 })).toBe(false);
    expect(isValidProblem({ array: [1, 2.5, 5], target: 2 })).toBe(false);
    expect(ActiveProblemSchema.safeParse({ array: [10, 5, 20], target: 10 }).success).toBe(false);
    expect(ActiveProblemSchema.safeParse({ array: [2, 4, 4, 8], target: 4 }).success).toBe(false);
  });

  it("isSameProblem compares array values and target accurately", () => {
    expect(isSameProblem(DEFAULT_PROBLEM, { array: [...PRACTICE_ARRAY], target: TARGET })).toBe(true);
    expect(isSameProblem(DEFAULT_PROBLEM, { array: [...PRACTICE_ARRAY], target: 20 })).toBe(false);
  });
});

describe("generateBinarySearchProblem", () => {
  it("generates valid present-target problems of requested length", () => {
    const p = generateBinarySearchProblem({ length: 11, targetMode: "present", rng: seededRng(42) });
    expect(p.array.length).toBe(11);
    expect(isValidProblem(p)).toBe(true);
    expect(computeTrace(p.array, p.target).found).toBe(true);
  });

  it("generates valid absent-target problems where computeTrace proves low > high", () => {
    const p = generateBinarySearchProblem({ length: 8, targetMode: "absent", rng: seededRng(99) });
    expect(p.array.length).toBe(8);
    expect(isValidProblem(p)).toBe(true);
    expect(p.array.includes(p.target)).toBe(false);
    expect(computeTrace(p.array, p.target).found).toBe(false);
  });

  it("generates boundary problems targeting index 0 or n - 1", () => {
    const p = generateBinarySearchProblem({ length: 9, targetMode: "boundary", rng: seededRng(7) });
    expect(isValidProblem(p)).toBe(true);
    expect(p.target === p.array[0] || p.target === p.array[p.array.length - 1]).toBe(true);
  });

  it("supports negative integers while remaining strictly ascending", () => {
    const p = generateBinarySearchProblem({ length: 10, allowNegatives: true, targetMode: "present", rng: seededRng(13) });
    expect(isValidProblem(p)).toBe(true);
    expect(p.array[0]).toBeLessThan(10);
  });

  it("clamps array length within MIN..MAX bounds", () => {
    expect(generateBinarySearchProblem({ length: 1, rng: seededRng(1) }).array.length).toBe(MIN_ARRAY_LENGTH);
    expect(generateBinarySearchProblem({ length: 50, rng: seededRng(2) }).array.length).toBe(MAX_ARRAY_LENGTH);
  });
});
