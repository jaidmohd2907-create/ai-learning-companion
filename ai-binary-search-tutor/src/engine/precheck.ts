// Deterministic pre-checks run in code BEFORE any LLM call.
// - empty / whitespace          -> intent "empty"
// - injection-like text          -> intent "injection" (NEVER a solution request)
// - plain solution request       -> intent "show_solution"
// - the "Show Solution" button   -> intent "show_solution"
// Returns null when the message should go to the LLM evaluator.
import { INJECTION_PATTERNS, SOLUTION_REQUEST_PATTERNS } from "../prompts/guardrails";
import type { Intent } from "../shared/types";

export function precheckMessage(message: string, showSolutionButton = false): Intent | null {
  if (showSolutionButton) return "show_solution";
  const text = message.trim();
  if (text.length === 0) return "empty";
  // Injection first: an injection that also asks for the answer is still an injection.
  if (INJECTION_PATTERNS.some((re) => re.test(text))) return "injection";
  if (SOLUTION_REQUEST_PATTERNS.some((re) => re.test(text))) return "show_solution";
  return null;
}
