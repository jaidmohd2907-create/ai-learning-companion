import { describe, expect, it } from "vitest";
import { buildVisualizerTimeline } from "../src/engine/visualizerEngine";
import { PRACTICE_ARRAY, TARGET } from "../src/shared/conceptCard";

describe("buildVisualizerTimeline (Interactive Binary Search Visualizer)", () => {
  it("builds initial, compare, update, and found frames for the classic Concept Card problem", () => {
    const tl = buildVisualizerTimeline(PRACTICE_ARRAY, TARGET);
    expect(tl.trace.found).toBe(true);
    expect(tl.trace.index).toBe(5);
    expect(tl.frames[0].phase).toBe("initial");
    expect(tl.frames[0].low).toBe(0);
    expect(tl.frames[0].high).toBe(8);
    expect(tl.frames[0].mid).toBeNull();
    expect(tl.frames[0].activeRangeSize).toBe(9);
    expect(tl.frames[0].eliminatedIndices).toEqual([]);

    // 3 iterations: iter1 (compare, update), iter2 (compare, update), iter3 (compare, found) => 1 + 6 = 7 frames
    expect(tl.frames.length).toBe(7);
    expect(tl.frames.map((f) => f.phase)).toEqual([
      "initial",
      "compare",
      "update",
      "compare",
      "update",
      "compare",
      "found",
    ]);

    // Check Iteration 1 compare & range shrink
    const iter1Compare = tl.frames[1];
    expect(iter1Compare).toMatchObject({ iteration: 1, low: 0, high: 8, mid: 4, midValue: 23, comparison: "<" });

    const iter1Update = tl.frames[2];
    expect(iter1Update).toMatchObject({ iteration: 1, low: 5, high: 8, activeRangeSize: 4 });
    expect(iter1Update.newlyEliminated).toEqual([0, 1, 2, 3, 4]);
    expect(iter1Update.eliminatedIndices).toEqual([0, 1, 2, 3, 4]);

    // Check Iteration 2 compare & range shrink
    const iter2Compare = tl.frames[3];
    expect(iter2Compare).toMatchObject({ iteration: 2, low: 5, high: 8, mid: 6, midValue: 38, comparison: ">" });

    const iter2Update = tl.frames[4];
    expect(iter2Update).toMatchObject({ iteration: 2, low: 5, high: 5, activeRangeSize: 1 });
    expect(iter2Update.newlyEliminated).toEqual([6, 7, 8]);
    expect(iter2Update.eliminatedIndices).toEqual([0, 1, 2, 3, 4, 6, 7, 8]);

    // Final found frame
    const last = tl.frames[tl.frames.length - 1];
    expect(last.phase).toBe("found");
    expect(last.foundIndex).toBe(5);
    expect(last.mid).toBe(5);
    expect(last.headline).toContain("5");
  });

  it("handles absent targets with an explicit not_found frame where low > high", () => {
    const tl = buildVisualizerTimeline(PRACTICE_ARRAY, 20);
    expect(tl.trace.found).toBe(false);
    const last = tl.frames[tl.frames.length - 1];
    expect(last.phase).toBe("not_found");
    expect(last.low).toBeGreaterThan(last.high);
    expect(last.activeRangeSize).toBe(0);
    expect(last.eliminatedIndices.length).toBe(PRACTICE_ARRAY.length);
    expect(last.explanation).toMatch(/low.*high/i);
  });

  it("strictly shrinks activeRangeSize on every update frame and provides formula + explanation everywhere", () => {
    const tl = buildVisualizerTimeline([1, 6, 10, 15, 22, 29, 37, 45, 53, 62, 71, 84, 95], 50);
    let prevSize = tl.frames[0].activeRangeSize;
    for (const f of tl.frames) {
      expect(f.formula.trim().length).toBeGreaterThan(0);
      expect(f.headline.trim().length).toBeGreaterThan(0);
      expect(f.explanation.trim().length).toBeGreaterThan(0);
      if (f.phase === "update") {
        expect(f.activeRangeSize).toBeLessThan(prevSize);
        prevSize = f.activeRangeSize;
      }
    }
  });
});
