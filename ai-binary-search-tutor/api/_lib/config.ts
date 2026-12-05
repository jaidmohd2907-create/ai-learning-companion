// ============================================================================
// Server-side AI configuration reader.
// IMPORTANT: this module is only imported from /api (never from src/App or any
// browser entry point). The API key is read from process.env at request time,
// is never logged, and is never included in any response.
// ============================================================================
export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";
export const GEMINI_ENV_KEY = "GEMINI_API_KEY";
export const GEMINI_ENV_MODEL = "GEMINI_MODEL";

const PLACEHOLDER_VALUES = new Set([
  "your_api_key_here",
  "your-gemini-api-key-here",
  "your_api_key",
  "api_key",
  "changeme",
  "change-me",
  "placeholder",
  "none",
  "null",
  "undefined",
]);

export interface GeminiConfig {
  configured: boolean;
  /** Present only server-side; never serialize this object to a client. */
  apiKey: string | null;
  model: string;
  keyFormatOk: boolean;
  reason?: "missing" | "placeholder";
}

/** Trim, strip wrapping quotes, and reject obvious placeholders. */
export function normalizeApiKey(raw: string | undefined | null): string | null {
  if (typeof raw !== "string") return null;
  let value = raw.trim();
  if (!value) return null;
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1).trim();
  }
  if (!value) return null;
  const lower = value.toLowerCase();
  if (PLACEHOLDER_VALUES.has(lower)) return null;
  if (/^your[-_ ]?/.test(lower)) return null;
  if (lower.includes("here") || lower.includes("<") || lower.includes("...")) return null;
  if (/\s/.test(value)) {
    // A key with internal whitespace is a pasted fragment, not a usable key.
    return null;
  }
  return value;
}

export function readGeminiConfig(env: NodeJS.ProcessEnv = process.env): GeminiConfig {
  const raw = env[GEMINI_ENV_KEY];
  const apiKey = normalizeApiKey(raw);
  const trimmedModel = (env[GEMINI_ENV_MODEL] ?? "").trim();
  const model = trimmedModel || DEFAULT_GEMINI_MODEL;
  return {
    configured: apiKey !== null,
    apiKey,
    model,
    // Diagnostic only — never block a differently formatted key.
    keyFormatOk: apiKey !== null && /^AIza[0-9A-Za-z_-]{20,}$/.test(apiKey),
    ...(apiKey === null
      ? { reason: raw && raw.trim().length > 0 ? ("placeholder" as const) : ("missing" as const) }
      : {}),
  };
}

/** Safe, non-secret view of the AI configuration for /api/health and response metadata. */
export function publicAiConfig(env: NodeJS.ProcessEnv = process.env): {
  provider: "gemini";
  model: string;
  configured: boolean;
  keyFormatOk: boolean;
} {
  const cfg = readGeminiConfig(env);
  return {
    provider: "gemini",
    model: cfg.model,
    configured: cfg.configured,
    keyFormatOk: cfg.keyFormatOk,
  };
}

/** Clamp a server-side timeout so a slow AI call can never exhaust the function. */
export function resolveTimeoutMs(env: NodeJS.ProcessEnv = process.env): number {
  const parsed = Number(env.GEMINI_TIMEOUT_MS);
  if (!Number.isFinite(parsed) || parsed <= 0) return 12_000;
  return Math.min(14_000, Math.max(4_000, Math.round(parsed)));
}
