// ============================================================================
// CONCEPT CARD — single source of truth for the whole application.
// The evaluator prompt, generator prompt, UI, fallback templates and tests
// all derive from this file. Do not introduce any topic outside this card.
// ============================================================================

import { computeTrace, type TraceStep } from "./trace";
import type { ActiveProblem } from "./types";

export const PRACTICE_ARRAY: readonly number[] = [3, 8, 12, 17, 23, 31, 38, 42, 56];
export const TARGET = 31;

export const MAX_TURNS = 3;
export const MAX_HINTS = 2;

export interface ConceptCard {
  title: string;
  learningObjective: string;
  algorithm: string[];
  keyPoints: string[];
  practiceProblem: {
    array: number[];
    target: number;
    assumptions: string;
  };
  referenceTrace: TraceStep[];
  referenceFinal: { index: number; midCount: number };
  checkpoints: string[];
  hintDescriptions: { hint1: string; hint2: string };
  /** Canonical, pre-approved, leak-free texts. Used as guard fallbacks and in
   *  rule-based fallback mode when the AI is unavailable. */
  texts: {
    clarification: string;
    hint1: string;
    hint2: string;
    redirect: string;
    reveal: string;
  };
}

export const CONCEPT_CARD: ConceptCard = {
  title: "Binary Search on a Sorted Array",
  learningObjective:
    "Explain how Binary Search works on a sorted array, trace how low/high change, and identify the target position.",
  algorithm: [
    "low = 0, high = n - 1.",
    "mid = floor((low + high) / 2).",
    "If a[mid] == target: found. If a[mid] < target: low = mid + 1. If a[mid] > target: high = mid - 1.",
    "Repeat while low <= high.",
    "If low > high: the target is not present.",
  ],
  keyPoints: [
    "The input must be sorted ascending.",
    "Each iteration halves the search range.",
    "Time complexity is O(log n).",
    "Iterative space complexity is O(1).",
  ],
  practiceProblem: {
    array: [...PRACTICE_ARRAY],
    target: TARGET,
    assumptions: "ascending order, distinct elements, zero-indexed",
  },
  // Reference trace for array [3,8,12,17,23,31,38,42,56], target 31.
  // Must stay in sync with computeTrace() — verified by unit tests.
  referenceTrace: [
    { iter: 1, low: 0, high: 8, mid: 4, midValue: 23, decision: "31 > 23, so low = mid + 1 = 5" },
    { iter: 2, low: 5, high: 8, mid: 6, midValue: 38, decision: "31 < 38, so high = mid - 1 = 5" },
    { iter: 3, low: 5, high: 5, mid: 5, midValue: 31, decision: "31 found at index 5" },
  ],
  referenceFinal: { index: 5, midCount: 3 },
  checkpoints: [
    "Why is sorted input needed?",
    "How is mid computed?",
    "Why can half of the range be discarded?",
    "How do low and high update?",
    "Why does the search terminate (found, or low > high)?",
  ],
  hintDescriptions: {
    hint1: "Guide the learner to compute the first mid and compare its value with the target.",
    hint2: "Help the learner narrow the range from the first comparison, WITHOUT revealing the final answer.",
  },
  texts: {
    clarification:
      "Thanks for sharing! To follow your reasoning, could you walk me through what you did first, what you compared, and what you concluded at the end?",
    hint1:
      "Let's take it one step at a time. Because the array is sorted, you don't need to look at every element: start with the full range of indices, from the first to the last. Which index is the middle of that range, what value sits there, and how does it compare with the target 31?",
    hint2:
      "Good — you compared the middle value with the target 31. Whichever side of it cannot contain 31 can be discarded entirely. After that first comparison, what are the new low and high, and which index do you inspect next?",
    redirect:
      "Let's stay with the binary search practice problem shown above. Whenever you're ready, share your trace: your starting low and high, each middle element you inspect, and where the search ends.",
    reveal:
      "Here is the reference solution. Because the array is sorted, each comparison lets us discard half of the remaining range: mid is floor((low+high)/2), and we set low = mid+1 when a[mid] < target, high = mid-1 when a[mid] > target. The search ends when we find the target or when low passes high (target absent). For the practice array this inspects 3 middle elements and finds the target 31 at index 5.",
  },
};

/** Render the concept card as markdown for embedding in system prompts.
 *  Defaults to the canonical Concept Card practice problem, or uses a validated
 *  Binary Search problem within the exact same Concept Card topic. */
export function conceptCardToMarkdown(problem?: ActiveProblem): string {
  const array = problem ? problem.array : CONCEPT_CARD.practiceProblem.array;
  const target = problem ? problem.target : CONCEPT_CARD.practiceProblem.target;
  const trace = problem
    ? computeTrace(array, target)
    : {
        steps: CONCEPT_CARD.referenceTrace,
        found: true,
        index: CONCEPT_CARD.referenceFinal.index,
        midCount: CONCEPT_CARD.referenceFinal.midCount,
      };
  const finalLine = trace.found
    ? `Final: index ${trace.index}, ${trace.midCount} middle elements inspected.`
    : `Final: not present (low > high), ${trace.midCount} middle elements inspected.`;

  return [
    `## ${CONCEPT_CARD.title}`,
    `Learning objective: ${CONCEPT_CARD.learningObjective}`,
    "",
    "### Algorithm (ascending, distinct elements, zero-indexed)",
    ...CONCEPT_CARD.algorithm.map((s, i) => `${i + 1}. ${s}`),
    "",
    "### Key points",
    ...CONCEPT_CARD.keyPoints.map((s) => `- ${s}`),
    "",
    `### Practice problem`,
    `Array a = [${array.join(", ")}] (sorted ascending, distinct, zero-indexed). Target = ${target}.`,
    `Task: trace the search — initial low/high, each mid with its value, the low/high updates, the final outcome (index or not present), and how many middle elements were inspected.`,
    "",
    "### Reference trace",
    "| Iter | Low | High | Mid | a[mid] | Decision |",
    "| --- | --- | --- | --- | --- | --- |",
    ...trace.steps.map(
      (s) => `| ${s.iter} | ${s.low} | ${s.high} | ${s.mid} | ${s.midValue} | ${s.decision} |`,
    ),
    finalLine,
    "",
    "### Evaluation checkpoints",
    ...CONCEPT_CARD.checkpoints.map((s) => `- ${s}`),
  ].join("\n");
}
