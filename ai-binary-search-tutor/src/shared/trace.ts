// Pure reference implementation of binary search tracing.
// Used by the UI (solution table), the API (reveal payload) and unit tests.

export interface TraceStep {
  iter: number;
  low: number; // low at the START of the iteration
  high: number; // high at the START of the iteration
  mid: number;
  midValue: number;
  decision: string;
}

export interface TraceResult {
  steps: TraceStep[];
  found: boolean;
  index: number | null;
  midCount: number; // number of middle elements inspected
}

/**
 * Trace binary search for `target` in a sorted (ascending, distinct) array.
 * 1. low = 0, high = n-1. 2. mid = floor((low+high)/2). 3. compare, update. 4. while low <= high.
 */
export function computeTrace(array: readonly number[], target: number): TraceResult {
  const steps: TraceStep[] = [];
  let low = 0;
  let high = array.length - 1;
  let iter = 0;
  let found = false;
  let index: number | null = null;

  while (low <= high) {
    iter += 1;
    const stepLow = low;
    const stepHigh = high;
    const mid = Math.floor((low + high) / 2);
    const midValue = array[mid];
    let decision: string;
    if (midValue === target) {
      decision = `${target} found at index ${mid}`;
      found = true;
      index = mid;
      steps.push({ iter, low: stepLow, high: stepHigh, mid, midValue, decision });
      break;
    }
    if (midValue < target) {
      decision = `${target} > ${midValue}, so low = mid + 1 = ${mid + 1}`;
      low = mid + 1;
    } else {
      decision = `${target} < ${midValue}, so high = mid - 1 = ${mid - 1}`;
      high = mid - 1;
    }
    steps.push({ iter, low: stepLow, high: stepHigh, mid, midValue, decision });
  }

  return { steps, found, index, midCount: steps.length };
}
