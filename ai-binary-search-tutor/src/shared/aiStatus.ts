// ============================================================================
// Client-safe AI status helpers. These messages are deliberately free of any
// environment-variable names, key material, or upstream response bodies.
// Exact setup instructions live in README.md / .env.example (server-side only).
// ============================================================================
import type { AiFailureCode, AiStatus } from "./types";

export const AI_FAILURE_MESSAGES: Record<AiFailureCode, string> = {
  missing_api_key:
    "The server-side AI key isn't configured, so tutoring is running in verified fallback mode. Turn limits, hints and safety guards still apply.",
  invalid_api_key:
    "Gemini rejected the server-side AI key. Fallback tutoring is active until the key is updated and the deployment is refreshed.",
  permission_denied:
    "The server-side AI key doesn't have permission for this model. Fallback tutoring is active.",
  quota_exceeded:
    "The Gemini free-tier quota is exhausted right now. Fallback tutoring is active; live AI resumes when quota resets.",
  rate_limited:
    "Gemini is receiving too many requests. Fallback tutoring is active for a moment.",
  timeout:
    "Gemini took too long to respond. Fallback tutoring is active for this turn.",
  network_error:
    "The AI provider couldn't be reached from the server. Fallback tutoring is active.",
  upstream_error:
    "Gemini returned a temporary server error. Fallback tutoring is active.",
  invalid_response:
    "Gemini returned an unexpected response that failed validation. Fallback tutoring is active.",
  model_unavailable:
    "The configured Gemini model isn't available on this key. Fallback tutoring is active.",
  ai_unavailable:
    "AI is temporarily unavailable, so this session runs in offline rule-based fallback mode.",
  server_unreachable:
    "The AI server couldn't be reached from this browser. This session is running locally in fallback mode.",
  unknown_error: "The AI provider hit an unexpected error. Fallback tutoring is active.",
};

export function describeAiFailure(code: AiFailureCode | undefined): string {
  return AI_FAILURE_MESSAGES[code ?? "unknown_error"];
}

/** Short label for badges: never includes secrets or env var names. */
export function shortAiLabel(ai: AiStatus | null | undefined): string {
  if (!ai) return "AI ready";
  if (ai.status === "ok") return "Gemini live";
  switch (ai.code) {
    case "missing_api_key":
      return "Fallback · no AI key";
    case "invalid_api_key":
    case "permission_denied":
      return "Fallback · key rejected";
    case "quota_exceeded":
    case "rate_limited":
      return "Fallback · quota";
    case "timeout":
    case "network_error":
    case "upstream_error":
      return "Fallback · AI offline";
    case "server_unreachable":
      return "Fallback · offline";
    default:
      return "Fallback mode";
  }
}

/** True only when a turn actually fell back; `null` means "not yet checked". */
export function isAiDegraded(ai: AiStatus | null | undefined): boolean {
  return ai?.status === "fallback";
}

/** True before the first AI response of a run (unknown, not necessarily broken). */
export function isAiUnknown(ai: AiStatus | null | undefined): boolean {
  return ai === null || ai === undefined;
}
