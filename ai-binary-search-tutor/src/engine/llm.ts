// LLM client interface. The real implementation lives server-side only
// (api/_lib/gemini.ts); tests inject mocks. The browser bundle never sees it
// except as `null` (offline fallback mode).
import type { Action, ActiveProblem, AiFailureCode, EvalResult, GenResult, HistoryEntry } from "../shared/types";

/** Internal hint used only by the server-side Gemini client (never sent to the browser). */
export type ProviderErrorHint = "schema" | "key" | "quota";

export class ProviderError extends Error {
  readonly code: AiFailureCode;
  readonly retryable: boolean;
  readonly httpStatus?: number;
  readonly hint?: ProviderErrorHint;

  constructor(
    message: string,
    options: {
      code?: AiFailureCode;
      retryable?: boolean;
      httpStatus?: number;
      hint?: ProviderErrorHint;
    } = {},
  ) {
    super(message);
    this.name = "ProviderError";
    this.code = options.code ?? "unknown_error";
    this.retryable = options.retryable ?? false;
    this.httpStatus = options.httpStatus;
    this.hint = options.hint;
  }
}

export interface EvaluateInput {
  learnerText: string;
  turn: number;
  hintsGiven: number;
  clarificationUsed: boolean;
  problem?: ActiveProblem;
}

export interface GenerateInput {
  action: Action;
  learnerText: string;
  eval: EvalResult | null;
  turn: number;
  history: HistoryEntry[];
  problem?: ActiveProblem;
  /** Set when asking for a guardrail-corrected regeneration. */
  fix?: string;
}

export interface LLM {
  evaluate(input: EvaluateInput): Promise<EvalResult>;
  generate(input: GenerateInput): Promise<GenResult>;
}
