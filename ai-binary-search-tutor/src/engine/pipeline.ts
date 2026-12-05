// ============================================================================
// Per-turn pipeline. Pure orchestration around an injectable LLM client, so it
// is fully testable with a mocked Gemini client and also runnable in the
// browser (offline mode, llm = null -> rule-based fallback, clearly labelled).
//
// 1. Pre-checks in code (empty / injection / show-solution / button).
// 2. Gemini ONCE as evaluator -> strict JSON (zod-validated by the caller's
//    client; here we trust the LLM interface). On provider failure -> labelled
//    rule-based fallback evaluator. A provider failure never double-counts a
//    turn: the turn is consumed exactly once, below, by the decision engine.
// 3. Deterministic decision engine.
// 4. Gemini as generator for the decided action (skipped when the pre-check
//    already decided show_solution/empty/injection? No — generator still
//    writes the redirect/reveal text; only the evaluator is skipped).
// 5. Output guard in code; regenerate once on violation, then safe template.
// ============================================================================
import { CONCEPT_CARD, MAX_HINTS, MAX_TURNS, PRACTICE_ARRAY, TARGET } from "../shared/conceptCard";
import { sanitizeMessage } from "../shared/sanitize";
import { computeTrace } from "../shared/trace";
import { describeAiFailure } from "../shared/aiStatus";
import type {
  Action,
  ActiveProblem,
  AiFailureCode,
  AiStatus,
  ApiResponse,
  EvalResult,
  GenResult,
  HistoryEntry,
  Intent,
  TutorState,
} from "../shared/types";
import { appendHistory, decide, EngineError, freshState } from "./decisionEngine";
import { fallbackEvaluate, fallbackSummary, nextStepFor, templateFor } from "./fallback";
import { ProviderError, type LLM } from "./llm";
import { isValidProblem } from "../shared/problems";
import { guardTutorText } from "./outputGuard";
import { precheckMessage } from "./precheck";

export { EngineError };

export interface TurnRequest {
  state: TutorState | null; // null -> fresh run (Start New Run)
  message: string;
  showSolution?: boolean;
  /** Optional Binary Search problem used ONLY when starting a fresh run (state === null). */
  problem?: ActiveProblem;
}

export interface TurnResult {
  state: TutorState;
  response: ApiResponse;
  fallbackMode: boolean;
}

export async function runTurn(req: TurnRequest, llm: LLM | null): Promise<TurnResult> {
  const message = sanitizeMessage(req.message);
  const showSolution = req.showSolution === true;

  // Lock problem strictly at turn 1 (fresh run); subsequent turns trust ONLY the signed state.
  let state: TutorState;
  if (req.state) {
    state = req.state;
  } else {
    state = freshState();
    if (req.problem) {
      if (!isValidProblem(req.problem)) {
        throw new EngineError("Invalid Binary Search problem: array must be strictly ascending, distinct integers (length 3–15).");
      }
      state = {
        ...state,
        problem: {
          ...(req.problem.id ? { id: String(req.problem.id).slice(0, 80) } : {}),
          ...(req.problem.title ? { title: String(req.problem.title).slice(0, 120) } : {}),
          array: [...req.problem.array],
          target: req.problem.target,
        },
      };
    }
  }

  if (state.status === "complete") {
    throw new EngineError("Run already complete — no further turns allowed.");
  }

  const activeProblem = state.problem;
  const activeArray = activeProblem ? activeProblem.array : PRACTICE_ARRAY;
  const activeTarget = activeProblem ? activeProblem.target : TARGET;

  // ---- Step 1: pre-checks in code -----------------------------------------
  const pre = precheckMessage(message, showSolution);
  let intent: Intent;
  let evalResult: EvalResult | null = null;
  let fallbackMode = false;

  // Structured diagnostics for the client (never contains key material).
  let aiFailure: AiFailureCode | null = null;
  const recordFailure = (err: unknown) => {
    fallbackMode = true;
    if (aiFailure) return; // keep the first, most specific failure
    if (!llm) aiFailure = "ai_unavailable";
    else if (err instanceof ProviderError) aiFailure = err.code;
    else aiFailure = "unknown_error";
  };

  if (pre) {
    intent = pre;
  } else {
    // ---- Step 2: evaluator (once). Provider failure -> labelled fallback --
    try {
      if (!llm) throw new ProviderError("No LLM client configured", { code: "ai_unavailable" });
      evalResult = await llm.evaluate({
        learnerText: message,
        turn: state.turn,
        hintsGiven: state.hintsGiven,
        clarificationUsed: state.clarificationUsed,
        ...(activeProblem ? { problem: activeProblem } : {}),
      });
      intent = evalResult.intent;
    } catch (err) {
      recordFailure(err);
      evalResult = fallbackEvaluate(message, activeProblem);
      intent = evalResult.intent;
    }
  }

  // ---- Step 3: deterministic decision engine ------------------------------
  const out = decide({ state, intent, eval: evalResult, showSolution });

  const historyAfterLearner = appendHistory(state.history, {
    role: "learner",
    text: message.slice(0, 1200) || "(empty message)",
  });

  // ---- Step 4: generator for the decided action ---------------------------
  const genInput = {
    action: out.action,
    learnerText: message,
    eval: evalResult,
    turn: state.turn,
    history: historyAfterLearner,
    ...(activeProblem ? { problem: activeProblem } : {}),
  };
  let gen: GenResult;
  try {
    if (!llm) throw new ProviderError("No LLM client configured", { code: "ai_unavailable" });
    gen = await llm.generate(genInput);
  } catch (err) {
    recordFailure(err);
    gen = { message: templateFor(out.action, { evalResult, problem: activeProblem }) };
  }

  // ---- Step 5: output guard in code ---------------------------------------
  let guard = guardTutorText(out.action, gen.message, activeProblem);
  if (!guard.ok && llm) {
    try {
      gen = await llm.generate({
        ...genInput,
        fix: `Your previous message violated the output guard (${guard.violations.join("; ")}). Rewrite it strictly within the rules for action "${out.action}" — no leaks, never exceed the hint level.`,
      });
      guard = guardTutorText(out.action, gen.message, activeProblem);
    } catch (err) {
      recordFailure(err);
      guard = { ok: false, violations: ["generator unavailable"] };
    }
  }
  if (!guard.ok) {
    // Safe templated text from the concept card (pre-approved, leak-free).
    gen = { message: templateFor(out.action, { evalResult, problem: activeProblem }) };
  }

  // ---- Assemble state + response ------------------------------------------
  const history = appendHistory(historyAfterLearner, {
    role: "tutor",
    action: out.action,
    text: gen.message.slice(0, 1200),
  });
  const newState: TutorState = { ...out.newState, history };

  const isSummary = out.action === "summary" || out.action === "reveal";
  const evidence =
    gen.evidence ??
    evalResult?.understandingEvidence ??
    (out.verdict === "correct" ? fallbackSummary(out).evidence : "");
  const nextStep = gen.nextStep ?? nextStepFor(evalResult?.misconceptionTag ?? null, out.label);

  const solution = out.revealSolution ? computeTrace(activeArray, activeTarget) : null;

  // Offline (browser fallback) vs server Gemini. Model is enriched server-side
  // by /api/turn; it is public configuration, never secret.
  const offlineMode = llm === null;
  const ai: AiStatus = fallbackMode
    ? {
        provider: offlineMode ? "offline" : "gemini",
        model: offlineMode ? "rule-based" : "",
        status: "fallback",
        code: aiFailure ?? "ai_unavailable",
        message: describeAiFailure(aiFailure ?? "ai_unavailable"),
      }
    : {
        provider: offlineMode ? "offline" : "gemini",
        model: offlineMode ? "rule-based" : "",
        status: "ok",
      };

  const response: ApiResponse = {
    ok: true,
    tutor: { kind: out.action, text: gen.message },
    verdict: out.verdict,
    label: out.label,
    misconceptionTag: evalResult?.misconceptionTag ?? null,
    ai,
    solution,
    summary: isSummary
      ? { label: out.label ?? "Getting Started", evidence, nextStep }
      : null,
    counters: {
      turn: newState.turn,
      maxTurns: MAX_TURNS,
      hintsGiven: newState.hintsGiven,
      maxHints: MAX_HINTS,
      clarificationUsed: newState.clarificationUsed,
      status: newState.status,
    },
    fallbackMode,
  };

  void CONCEPT_CARD;
  return { state: newState, response, fallbackMode };
}

export type { Action, HistoryEntry };
