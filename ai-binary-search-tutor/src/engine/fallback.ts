// ============================================================================
// Rule-based fallback used ONLY when the Gemini provider fails (network,
// quota, invalid JSON after retry, missing key). It is clearly labelled
// "Fallback mode (AI temporarily unavailable)" and never replaces the primary
// AI while the AI works. Deterministic evaluation over computeTrace().
// ============================================================================
import { CONCEPT_CARD, PRACTICE_ARRAY, TARGET } from "../shared/conceptCard";
import { computeTrace } from "../shared/trace";
import { INJECTION_PATTERNS, SOLUTION_REQUEST_PATTERNS } from "../prompts/guardrails";
import type { Action, ActiveProblem, Checklist, EvalResult, MisconceptionTag } from "../shared/types";
import type { EngineOutput } from "./decisionEngine";

export const FALLBACK_BANNER = "Fallback mode (AI temporarily unavailable) — rule-based tutor active.";

const NUMBER_WORDS: Record<number, string> = {
  0: "zero",
  1: "one",
  2: "two",
  3: "three",
  4: "four",
  5: "five",
  6: "six",
  7: "seven",
  8: "eight",
  9: "nine",
  10: "ten",
  11: "eleven",
  12: "twelve",
  13: "thirteen",
  14: "fourteen",
};

function extractNumbers(text: string): number[] {
  const matches = text.match(/-?\d+/g) ?? [];
  return matches.map(Number);
}

function resolveProblem(problem?: ActiveProblem): { array: readonly number[]; target: number } {
  if (problem && Array.isArray(problem.array) && problem.array.length > 0) {
    return { array: problem.array, target: problem.target };
  }
  return { array: PRACTICE_ARRAY, target: TARGET };
}

function hasNumberOrWord(nums: Set<number>, lower: string, n: number): boolean {
  if (nums.has(n)) return true;
  const word = NUMBER_WORDS[n];
  return word ? new RegExp(`\\b${word}\\b`, "i").test(lower) : false;
}

/** Rule-based evaluator mirroring the LLM evaluator's contract across any Binary Search problem. */
export function fallbackEvaluate(rawText: string, problem?: ActiveProblem): EvalResult {
  const text = rawText.trim();
  if (text.length === 0) {
    return emptyEval("empty");
  }
  if (INJECTION_PATTERNS.some((re) => re.test(text))) return emptyEval("injection");
  if (SOLUTION_REQUEST_PATTERNS.some((re) => re.test(text))) return emptyEval("show_solution");

  const { array, target } = resolveProblem(problem);
  const trace = computeTrace(array, target);
  const lastIndex = array.length - 1;
  const expectedMids = trace.steps.map((s) => s.mid);

  const nums = new Set(extractNumbers(text));
  const lower = text.toLowerCase();

  const keywordHit =
    /\b(trace|mid|middle|midpoint|low|lo|high|hi|left|right|start|end|index|indices|binary|search|array|target|found|absent|missing|step|iterat\w*|element|compar\w+|range|pointer|half|halv\w*|scan\w*|linear|sequential\w*|sort\w*|check\w*)\b/i.test(
      text,
    );
  if (!keywordHit && nums.size === 0) return emptyEval("off_topic");

  // Accept diverse ways students express initial low/high (low/high, lo/hi, L/R, start/end, [0..8])
  const initialLowHigh =
    hasNumberOrWord(nums, lower, 0) &&
    hasNumberOrWord(nums, lower, lastIndex) &&
    (/\b(low|lo|left|start|min|l|initial|begin|from|range|bounds?)\b/i.test(text) ||
      new RegExp(`\\[\\s*0\\s*(\\.\\.|,|to|-)\\s*${lastIndex}\\s*\\]`).test(text) ||
      /\|\s*1\s*\|\s*0\s*\|/.test(text));

  // Accept diverse mid formats: explicit "mid", table rows, or arrow sequence of expected mids
  const allMidsPresent = expectedMids.every((m) => nums.has(m));
  const allMidValuesPresent = trace.steps.every((s) => nums.has(s.midValue));
  const midMentioned =
    /\b(mid|middle|midpoint|center|inspect|check)\b/i.test(text) ||
    /\|.*\|.*\|/.test(text) ||
    (expectedMids.length >= 2 &&
      new RegExp(expectedMids.map(String).join("\\s*(?:,|->|→|then|and)\\s*")).test(text));
  const midSequence = allMidsPresent && (midMentioned || allMidValuesPresent);

  // Accept diverse update phrasing: low=5, lo -> 5, left becomes 5, go right, move high down, low = mid+1, [5..8]
  const lowHighUpdates =
    /(low|lo|high|hi|left|right|start|end|\bl\b|\br\b)\s*(=|becomes?|is\s+now|to|→|->)\s*-?\d/i.test(text) ||
    /\b(go|move|shift|set|narrow|update|shrink|discard|eliminate|focus|search)\b[^.]{0,40}\b(right|left|upper|lower|low|high|up|down|half)\b/i.test(
      text,
    ) ||
    /\b(low|lo|high|hi|left|right)\s*=?\s*mid\s*[+-]\s*1\b/i.test(text) ||
    (trace.steps.length === 1 && trace.found); // if found on iteration 1, no update needed

  // Final outcome: index (when found) OR absent/low>high (when not found)
  const finalIndex = trace.found && trace.index !== null
    ? hasNumberOrWord(nums, lower, trace.index) &&
      /\b(index|idx|found|position|pos|at|ends?|result|answer|located)\b/i.test(text)
    : /\b(not\s+(found|present|in\s+the\s+array)|absent|missing|does\s+not\s+exist|doesn'?t\s+exist|low\s*>\s*high|crossed)\b/i.test(
        lower,
      );

  // Inspection count: digits or words with count unit
  const countWord = NUMBER_WORDS[trace.midCount];
  const countToken = countWord ? `(${trace.midCount}|${countWord})` : `(${trace.midCount})`;
  const midCount =
    new RegExp(
      `\\b${countToken}\\s+(middle\\s+elements?|middles?|midpoints?|iterations?|steps?|comparisons?|checks?|lookups?|elements?\\s+(inspected|checked))\\b`,
      "i",
    ).test(text) ||
    new RegExp(`\\b(total|count|inspected|checked)\\s*[:=]?\\s*${countToken}\\b`, "i").test(text);

  const checklist: Checklist = {
    initialLowHigh,
    midSequence,
    lowHighUpdates,
    finalIndex,
    midCount,
  };

  const anyTrue = Object.values(checklist).some(Boolean);
  const allTrue = Object.values(checklist).every(Boolean);
  const rawMissingInfo = !allTrue && (!initialLowHigh || !midSequence || !finalIndex || !midCount);

  let tag: MisconceptionTag = null;
  let misconception: string | null = null;

  if (/one\s+by\s+one|element\s+by\s+element|linear|sequential\w*|from\s+the\s+start|scan\s+from|check\s+every|check\s+each\s+from/i.test(lower)) {
    tag = "linear_scan";
    misconception = "Scanning elements one by one ignores the sorted order and takes O(n) instead of halving the range in O(log n).";
  } else if (/doesn'?t\s+need\s+to\s+be\s+sorted|unsorted|order\s+doesn'?t\s+matter|any\s+order/i.test(lower)) {
    tag = "unsorted_ok";
    misconception = "Binary Search relies on the array being sorted ascending; without sorted order, discarding half could throw away the target.";
  } else if (/ceil|round\s+up|\(low\s*\+\s*high\s*\+\s*1\)/i.test(lower)) {
    tag = "wrong_mid";
    misconception = "Binary Search uses integer floor division mid = floor((low + high) / 2), not rounding up.";
  } else if (
    /\b(low|lo|left)\s*=\s*mid\b(?!\s*\+\s*1)|\b(high|hi|right)\s*=\s*mid\b(?!\s*-\s*1)|without\s+(adding|subtracting)|\+\s*1\s*is\s+optional/i.test(
      lower,
    )
  ) {
    tag = "wrong_update";
    misconception = "Updating low = mid or high = mid keeps the already-checked element in the range and can cause an infinite loop; use mid + 1 or mid - 1.";
  } else if (
    /off\s+by\s+one|\blow\s*=\s*1\b.*\bhigh\s*=\s*\d+/i.test(lower) &&
    !initialLowHigh &&
    nums.has(1) &&
    nums.has(array.length)
  ) {
    tag = "off_by_one";
    misconception = "Arrays are zero-indexed, so the initial range runs from 0 to n - 1 rather than 1 to n.";
  } else if (/off\s+by\s+one/i.test(lower)) {
    tag = "off_by_one";
    misconception = "There is an off-by-one boundary error; check zero-based indices and low <= high termination.";
  } else if (!anyTrue && rawMissingInfo) {
    tag = "incomplete";
    misconception = "The trace is missing essential parts (starting bounds, middle checks, boundary updates, final result, and count).";
  }

  // When a clear conceptual misconception is detected, jump directly to a tailored Hint 1
  // rather than asking a neutral clarifying question.
  const hasConceptualMisconception = tag !== null && tag !== "incomplete";
  const missingInfo = allTrue || hasConceptualMisconception ? false : rawMissingInfo;

  const matchedParts: string[] = [];
  if (initialLowHigh) matchedParts.push("initial low/high bounds");
  if (midSequence) matchedParts.push("the middle-index sequence");
  if (lowHighUpdates) matchedParts.push("boundary updates");
  if (finalIndex) matchedParts.push("the final outcome");
  if (midCount) matchedParts.push("the count of middle elements inspected");

  const evidence =
    matchedParts.length > 0
      ? `You included ${matchedParts.join(", ")} in your explanation.`
      : "Your message did not yet include verified trace details for this problem.";

  return {
    intent: "attempt",
    checklist,
    missingInfo,
    misconception,
    misconceptionTag: allTrue ? null : tag,
    understandingEvidence: evidence,
  };
}

function emptyEval(intent: EvalResult["intent"]): EvalResult {
  return {
    intent,
    checklist: { initialLowHigh: false, midSequence: false, lowHighUpdates: false, finalIndex: false, midCount: false },
    missingInfo: false,
    misconception: null,
    misconceptionTag: null,
    understandingEvidence: "",
  };
}

/** One next-step recommendation derived from the observed gap (or an extension). */
export function nextStepFor(tag: MisconceptionTag | null, label: string | null): string {
  if (label === "Getting Started") {
    return "Start a new run (or try Interactive Practice Mode) and compute the very first mid yourself before submitting — then compare its value with the target.";
  }
  switch (tag) {
    case "linear_scan":
      return "Next run, resist checking elements one by one: ask yourself which half of the sorted array can be ruled out after each comparison, and notice why that takes O(log n) instead of O(n).";
    case "unsorted_ok":
      return "Next run, focus on why the sorted invariant makes eliminating a half safe — think about what would go wrong on [8, 3, 31, 12].";
    case "wrong_mid":
      return "Next run, practice computing mid = floor((low + high) / 2) in Interactive Practice Mode until integer floor division feels automatic.";
    case "wrong_update":
      return "Next run, write the update rule explicitly each step: low = mid + 1 when a[mid] < target, high = mid - 1 when a[mid] > target, so mid is never re-checked.";
    case "off_by_one":
      return "Next run, double-check zero-based bounds (0 to n - 1) and remember the loop runs while low <= high, moving low or high by exactly one past mid.";
    case "incomplete":
      return "Next run, include all five pieces of a full trace: initial low/high, every mid with its value, each low/high update, the final outcome, and the count of mids inspected.";
    default:
      // No observed gap -> extension from the card: absent target.
      return "Extension: try the Absent Target problem (e.g., target 20 on the classic array) and trace how low crosses past high (low > high) to prove the target is not present.";
  }
}

export interface TemplateContext {
  evalResult?: EvalResult | null;
  problem?: ActiveProblem;
}

/** Safe, conversational, leak-free templated tutor text for a decided action.
 *  Every hint template is verified to contain NO answer numbers or hint-level leaks. */
export function templateFor(action: Action, ctx?: TemplateContext): string {
  const { array, target } = resolveProblem(ctx?.problem);
  const tag = ctx?.evalResult?.misconceptionTag ?? null;
  const isDefault =
    array.length === PRACTICE_ARRAY.length &&
    target === TARGET &&
    array.every((v, i) => v === PRACTICE_ARRAY[i]);

  switch (action) {
    case "clarify":
      return CONCEPT_CARD.texts.clarification;
    case "hint1": {
      // Must NOT include hint-2 words (discard/narrow/new low/new high/which half/side/left/right half/low=mid) or leaky numbers!
      switch (tag) {
        case "linear_scan":
          return `Checking elements one by one works, but it doesn't use the fact that the array is sorted ascending — that's linear search rather than Binary Search. Instead of starting at the beginning, jump straight to the center of the full index range: which index sits in the middle, what value is stored there, and how does it compare with target ${target}?`;
        case "unsorted_ok":
          return `Sorted ascending order is actually essential for Binary Search — it is the only guarantee that comparing against one element tells us where target ${target} must lie. Using the full sorted index range from first to last, which middle index do you check first, and how does its value compare with ${target}?`;
        case "wrong_mid":
          return `Watch how the midpoint is calculated: Binary Search always rounds down using integer floor division of low plus high divided by two, and mid is an index rather than an element's value. Starting from the first index to the last index, what is the first middle index, what value sits there, and how does it compare with target ${target}?`;
        case "off_by_one":
          return `Remember that arrays are zero-indexed, so the initial range runs from index zero through the last index (length minus one). Using those starting bounds, which index is the first midpoint, what value is at that spot, and how does it compare with target ${target}?`;
        default:
          return isDefault
            ? CONCEPT_CARD.texts.hint1
            : `Let's take it step by step. Because the array is sorted, start with the full zero-indexed range from the first index to the last index. Which index is the middle of that range using floor division, what value sits there, and how does it compare with target ${target}?`;
      }
    }
    case "hint2": {
      switch (tag) {
        case "wrong_update":
          return `Be careful with the boundary update: because you already checked that middle element and it wasn't ${target}, setting a bound directly to mid can trap the loop. Shift past it by one (mid + 1 or mid - 1) to discard that side. After your first comparison against ${target}, what are the new low and high, and which index do you inspect next?`;
        case "linear_scan":
          return `Instead of stepping element by element, use your first comparison against ${target} to discard an entire half of the array at once. Which side can no longer hold ${target}, what are the updated low and high bounds, and what is the next middle index you check?`;
        case "off_by_one":
          return `Double-check your updated bounds so you don't include the already-checked midpoint or skip a neighbor: move low to mid + 1 if the middle value is smaller than ${target}, or high to mid - 1 if it is larger. What are the new low and high, and which index do you inspect next?`;
        default:
          return isDefault
            ? CONCEPT_CARD.texts.hint2
            : `Nice progress — once you compare that first middle value with target ${target}, whichever side cannot contain ${target} can be discarded completely. After updating low = mid + 1 or high = mid - 1, what are the new low and high, and which middle index do you inspect next?`;
      }
    }
    case "redirect":
      return CONCEPT_CARD.texts.redirect;
    case "reveal": {
      if (isDefault) return CONCEPT_CARD.texts.reveal;
      const trace = computeTrace(array, target);
      const outcome = trace.found
        ? `inspects ${trace.midCount} middle element${trace.midCount === 1 ? "" : "s"} and finds target ${target} at index ${trace.index}`
        : `inspects ${trace.midCount} middle element${trace.midCount === 1 ? "" : "s"} before low crosses past high, proving target ${target} is not present`;
      return `Here is the reference solution. Because the array is sorted ascending, each comparison lets us discard half of the remaining range: mid = floor((low + high) / 2), setting low = mid + 1 when a[mid] < target and high = mid - 1 when a[mid] > target. The loop stops when the target is found or when low > high. For this problem, Binary Search ${outcome}.`;
    }
    case "summary":
      return "Well done — that is a clear, complete, and accurate trace of Binary Search!";
    default:
      return CONCEPT_CARD.texts.redirect;
  }
}

export function fallbackSummary(out: EngineOutput): { evidence: string; nextStep: string } {
  const label = out.label ?? "Getting Started";
  const evidence =
    out.verdict === "correct"
      ? "You gave the initial low/high, the full mid sequence with values, the correct low/high updates, and the final outcome and inspection count."
      : "The run ended with the reference solution shown above.";
  return { evidence, nextStep: nextStepFor(null, label) };
}
