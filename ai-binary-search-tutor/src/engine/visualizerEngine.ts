// ============================================================================
// Pure frame generator for the Interactive Binary Search Visualizer.
// Converts computeTrace(array, target) into explicit animation frames so the
// UI can animate every comparison, highlight Low/High/Mid, show shrinking
// ranges, and display live step-by-step explanations.
// ============================================================================
import { computeTrace, type TraceResult } from "../shared/trace";

export type VisualizerPhase = "initial" | "compare" | "update" | "found" | "not_found";

export type ComparisonOp = "<" | ">" | "==" | null;

export interface VisualizerFrame {
  frameIndex: number;
  phase: VisualizerPhase;
  iteration: number; // 0 for initial, 1..k for trace iterations
  totalIterations: number;
  low: number;
  high: number;
  mid: number | null;
  prevMid: number | null;
  midValue: number | null;
  comparison: ComparisonOp;
  /** Indices strictly outside the current active [low, high] range. */
  eliminatedIndices: number[];
  /** Indices discarded specifically on this frame (for highlight animation). */
  newlyEliminated: number[];
  /** Count of remaining active elements in [low, high]. */
  activeRangeSize: number;
  /** Which trace step rows (1-based iter) are completed or active up to this frame. */
  completedIterations: number;
  formula: string;
  headline: string;
  explanation: string;
  foundIndex: number | null;
}

export interface VisualizerTimeline {
  array: number[];
  target: number;
  trace: TraceResult;
  frames: VisualizerFrame[];
}

function indicesOutside(length: number, low: number, high: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < length; i++) {
    if (i < low || i > high) out.push(i);
  }
  return out;
}

function rangeIndices(from: number, to: number): number[] {
  const out: number[] = [];
  for (let i = from; i <= to; i++) out.push(i);
  return out;
}

/** Build the complete deterministic animation timeline for any sorted array & target. */
export function buildVisualizerTimeline(array: readonly number[], target: number): VisualizerTimeline {
  const arr = [...array];
  const trace = computeTrace(arr, target);
  const frames: VisualizerFrame[] = [];
  const n = arr.length;
  const totalIterations = trace.steps.length;

  // Frame 0: initial full range
  frames.push({
    frameIndex: 0,
    phase: "initial",
    iteration: 0,
    totalIterations,
    low: 0,
    high: n - 1,
    mid: null,
    prevMid: null,
    midValue: null,
    comparison: null,
    eliminatedIndices: [],
    newlyEliminated: [],
    activeRangeSize: n,
    completedIterations: 0,
    formula: `low = 0, high = ${n - 1} (n - 1)`,
    headline: "Ready to Search",
    explanation: `Start with the entire sorted array of ${n} elements (indices 0 to ${n - 1}). We are searching for target ${target}. Because the array is sorted ascending, checking the middle element lets us eliminate half the range at each step.`,
    foundIndex: null,
  });

  let finalLow = 0;
  let finalHigh = n - 1;

  for (const step of trace.steps) {
    const { iter, low, high, mid, midValue } = step;
    const activeSize = Math.max(0, high - low + 1);
    const comparison: ComparisonOp = midValue === target ? "==" : midValue < target ? "<" : ">";

    // Phase A: Compute mid & compare a[mid] with target
    const compareExplanation =
      comparison === "=="
        ? `Compute mid = floor((${low} + ${high}) / 2) = ${mid}. The value a[${mid}] is ${midValue}, which equals target ${target}!`
        : comparison === "<"
          ? `Compute mid = floor((${low} + ${high}) / 2) = ${mid}. Since a[${mid}] = ${midValue} is less than target ${target}, every element from index ${low} through ${mid} must also be smaller than ${target} (sorted ascending).`
          : `Compute mid = floor((${low} + ${high}) / 2) = ${mid}. Since a[${mid}] = ${midValue} is greater than target ${target}, every element from index ${mid} through ${high} must also be larger than ${target} (sorted ascending).`;

    frames.push({
      frameIndex: frames.length,
      phase: "compare",
      iteration: iter,
      totalIterations,
      low,
      high,
      mid,
      prevMid: null,
      midValue,
      comparison,
      eliminatedIndices: indicesOutside(n, low, high),
      newlyEliminated: [],
      activeRangeSize: activeSize,
      completedIterations: iter,
      formula: `mid = floor((${low} + ${high}) / 2) = ${mid}  →  a[${mid}] = ${midValue} ${comparison} ${target}`,
      headline: `Iteration ${iter}: Inspect mid = ${mid} (a[${mid}] = ${midValue})`,
      explanation: compareExplanation,
      foundIndex: null,
    });

    // Phase B: Found OR shrink search range
    if (comparison === "==") {
      frames.push({
        frameIndex: frames.length,
        phase: "found",
        iteration: iter,
        totalIterations,
        low,
        high,
        mid,
        prevMid: mid,
        midValue,
        comparison: "==",
        eliminatedIndices: indicesOutside(n, low, high),
        newlyEliminated: [],
        activeRangeSize: activeSize,
        completedIterations: iter,
        formula: `Found: a[${mid}] == ${target} (${trace.midCount} middle element${trace.midCount === 1 ? "" : "s"} checked)`,
        headline: `Target ${target} Found at Index ${mid}!`,
        explanation: `Match confirmed at index ${mid}. Binary Search stops immediately after checking only ${trace.midCount} of ${n} elements — achieving O(log n) time and O(1) extra space.`,
        foundIndex: mid,
      });
      finalLow = low;
      finalHigh = high;
    } else if (comparison === "<") {
      const nextLow = mid + 1;
      const nextHigh = high;
      finalLow = nextLow;
      finalHigh = nextHigh;
      const newlyEliminated = rangeIndices(low, mid);
      const remaining = Math.max(0, nextHigh - nextLow + 1);
      frames.push({
        frameIndex: frames.length,
        phase: "update",
        iteration: iter,
        totalIterations,
        low: nextLow,
        high: nextHigh,
        mid: null,
        prevMid: mid,
        midValue,
        comparison: "<",
        eliminatedIndices: indicesOutside(n, nextLow, nextHigh),
        newlyEliminated,
        activeRangeSize: remaining,
        completedIterations: iter,
        formula: `a[${mid}] < ${target}  ⇒  low = mid + 1 = ${nextLow} (high stays ${nextHigh})`,
        headline: `Iteration ${iter}: Discard Left Half → low = ${nextLow}`,
        explanation: `Set low = mid + 1 = ${nextLow} to skip index ${mid} (already checked) and everything to its left (${newlyEliminated.length} element${newlyEliminated.length === 1 ? "" : "s"} eliminated). ${
          remaining > 0
            ? `The active search window shrinks from ${activeSize} to ${remaining} element${remaining === 1 ? "" : "s"} [${nextLow}..${nextHigh}].`
            : `Now low (${nextLow}) > high (${nextHigh}), leaving 0 elements to inspect.`
        }`,
        foundIndex: null,
      });
    } else {
      const nextLow = low;
      const nextHigh = mid - 1;
      finalLow = nextLow;
      finalHigh = nextHigh;
      const newlyEliminated = rangeIndices(mid, high);
      const remaining = Math.max(0, nextHigh - nextLow + 1);
      frames.push({
        frameIndex: frames.length,
        phase: "update",
        iteration: iter,
        totalIterations,
        low: nextLow,
        high: nextHigh,
        mid: null,
        prevMid: mid,
        midValue,
        comparison: ">",
        eliminatedIndices: indicesOutside(n, nextLow, nextHigh),
        newlyEliminated,
        activeRangeSize: remaining,
        completedIterations: iter,
        formula: `a[${mid}] > ${target}  ⇒  high = mid - 1 = ${nextHigh} (low stays ${nextLow})`,
        headline: `Iteration ${iter}: Discard Right Half → high = ${nextHigh}`,
        explanation: `Set high = mid - 1 = ${nextHigh} to skip index ${mid} (already checked) and everything to its right (${newlyEliminated.length} element${newlyEliminated.length === 1 ? "" : "s"} eliminated). ${
          remaining > 0
            ? `The active search window shrinks from ${activeSize} to ${remaining} element${remaining === 1 ? "" : "s"} [${nextLow}..${nextHigh}].`
            : `Now low (${nextLow}) > high (${nextHigh}), leaving 0 elements to inspect.`
        }`,
        foundIndex: null,
      });
    }
  }

  // If absent, add explicit termination frame showing low > high
  if (!trace.found) {
    frames.push({
      frameIndex: frames.length,
      phase: "not_found",
      iteration: totalIterations,
      totalIterations,
      low: finalLow,
      high: finalHigh,
      mid: null,
      prevMid: trace.steps[trace.steps.length - 1]?.mid ?? null,
      midValue: null,
      comparison: null,
      eliminatedIndices: rangeIndices(0, n - 1),
      newlyEliminated: [],
      activeRangeSize: 0,
      completedIterations: totalIterations,
      formula: `low (${finalLow}) > high (${finalHigh})  ⇒  Not Present`,
      headline: `Search Terminated: ${target} Is Not Present`,
      explanation: `Because low (${finalLow}) has crossed past high (${finalHigh}), the remaining range is empty and the loop condition (low <= high) becomes false. Binary Search proves ${target} is absent after only ${trace.midCount} middle check${trace.midCount === 1 ? "" : "s"}.`,
      foundIndex: null,
    });
  }

  return { array: arr, target, trace, frames };
}
