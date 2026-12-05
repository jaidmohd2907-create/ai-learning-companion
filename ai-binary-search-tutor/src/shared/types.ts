// Shared types used by the client, the serverless API, and the tests.

export type Intent = "attempt" | "show_solution" | "off_topic" | "injection" | "empty";

export interface Checklist {
  initialLowHigh: boolean;
  midSequence: boolean;
  lowHighUpdates: boolean;
  finalIndex: boolean;
  midCount: boolean;
}

export type MisconceptionTag =
  | "linear_scan"
  | "unsorted_ok"
  | "wrong_mid"
  | "wrong_update"
  | "off_by_one"
  | "incomplete"
  | null;

export interface EvalResult {
  intent: Intent;
  checklist: Checklist;
  missingInfo: boolean;
  misconception: string | null;
  misconceptionTag: MisconceptionTag;
  understandingEvidence: string;
}

export type Verdict = "correct" | "partial" | "incorrect";

export type Action = "clarify" | "hint1" | "hint2" | "redirect" | "reveal" | "summary";

export type Label = "Demonstrated Understanding" | "Developing" | "Getting Started";

export interface HistoryEntry {
  role: "learner" | "tutor";
  text: string;
  action?: Action;
}

/** Compact problem descriptor stored inside HMAC-signed TutorState. */
export interface ActiveProblem {
  id?: string;
  title?: string;
  array: number[];
  target: number;
}

export interface TutorState {
  turn: number; // 1-based turn currently being processed
  hintsGiven: number;
  clarificationUsed: boolean;
  status: "active" | "complete";
  solutionRevealed: boolean;
  label: Label | null;
  history: HistoryEntry[];
  /** Optional custom Binary Search problem locked into the signed state token. */
  problem?: ActiveProblem;
}

export interface GenResult {
  message: string;
  evidence?: string;
  nextStep?: string;
}

export interface SolutionPayload {
  steps: import("./trace").TraceStep[];
  found: boolean;
  index: number | null;
  midCount: number;
}

export interface SummaryPayload {
  label: Label;
  evidence: string;
  nextStep: string;
}

/** Machine-readable AI failure reasons (safe to send to the browser). */
export type AiFailureCode =
  | "missing_api_key"
  | "invalid_api_key"
  | "permission_denied"
  | "quota_exceeded"
  | "rate_limited"
  | "timeout"
  | "network_error"
  | "upstream_error"
  | "invalid_response"
  | "model_unavailable"
  | "ai_unavailable"
  | "server_unreachable"
  | "unknown_error";

/** Non-secret description of the AI provider used for a response. */
export interface AiStatus {
  provider: "gemini" | "offline";
  model: string;
  status: "ok" | "fallback";
  code?: AiFailureCode;
  message?: string;
}

export interface ApiResponse {
  ok: true;
  tutor: { kind: Action; text: string };
  verdict: Verdict | null;
  label: Label | null;
  misconceptionTag?: MisconceptionTag;
  /** Whether Gemini answered this turn, or the labelled rule-based fallback did. */
  ai: AiStatus;
  solution: SolutionPayload | null;
  summary: SummaryPayload | null;
  counters: {
    turn: number; // next turn number (turn just processed + 1), capped display in UI
    maxTurns: number;
    hintsGiven: number;
    maxHints: number;
    clarificationUsed: boolean;
    status: "active" | "complete";
  };
  fallbackMode: boolean;
  token?: string;
}
