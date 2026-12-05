// ============================================================================
// Server-side-only Gemini client (REST, JSON mode with responseSchema).
//
// SECURITY CONTRACT
// - The API key is read from process.env at request time and sent ONLY in the
//   x-goog-api-key header of a server-to-server HTTPS request.
// - The key is never returned, logged, embedded in prompts, or bundled to the
//   browser (this file is imported exclusively from /api).
// - Error messages are constructed from a small allowlist of fields; upstream
//   response bodies are never echoed verbatim.
//
// RELIABILITY
// - Hard AbortController timeout (default 20s, env-clamped 4–25s).
// - One retry for transient failures (timeouts, network, 429/5xx, invalid JSON).
// - No retry for missing/invalid keys or unavailable models.
// - If a model rejects responseSchema, retry once in JSON mime mode without it.
// ============================================================================
import {
  buildEvaluatorSystemPrompt,
  buildEvaluatorUserPrompt,
  EVALUATOR_RESPONSE_SCHEMA,
} from "../../src/prompts/evaluatorPrompt";
import {
  buildGeneratorSystemPrompt,
  buildGeneratorUserPrompt,
  GENERATOR_RESPONSE_SCHEMA,
} from "../../src/prompts/generatorPrompt";
import { EvalResultSchema, GenResultSchema } from "../../src/engine/schemas";
import { ProviderError, type LLM } from "../../src/engine/llm";
import { readGeminiConfig, resolveTimeoutMs } from "./config";

const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta";
const MAX_ATTEMPTS = 2; // initial try + one retry

interface GeminiSuccess {
  candidates?: {
    content?: { parts?: { text?: string }[] };
    finishReason?: string;
  }[];
  promptFeedback?: { blockReason?: string };
}

interface GeminiErrorBody {
  error?: {
    code?: number;
    message?: string;
    status?: string;
    details?: { reason?: string; [key: string]: unknown }[];
  };
}

/** Remove any accidental key/credential material before a message leaves the server. */
export function redactSecrets(text: string, secret?: string | null): string {
  let safe = text;
  if (secret && secret.length >= 6) {
    safe = safe.split(secret).join("[redacted]");
  }
  return safe
    .replace(/key=[^&\s"']+/gi, "key=[redacted]")
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, "[redacted]")
    .slice(0, 300);
}

/** Translate a Google API HTTP error into a safe, classified ProviderError. */
export function classifyGeminiHttpError(
  status: number,
  bodyText: string,
  secret?: string | null,
): ProviderError {
  let parsed: GeminiErrorBody = {};
  try {
    parsed = JSON.parse(bodyText) as GeminiErrorBody;
  } catch {
    parsed = {};
  }
  const reason =
    parsed.error?.details?.find((d) => typeof d?.reason === "string")?.reason ??
    parsed.error?.status ??
    "";
  const upstreamMessage = parsed.error?.message ?? "";
  const combined = `${reason} ${upstreamMessage}`.toLowerCase();
  const safeDetail = redactSecrets(upstreamMessage, secret);

  // Invalid / missing keys are never retryable.
  if (
    combined.includes("api_key_invalid") ||
    combined.includes("api key not valid") ||
    combined.includes("invalid api key")
  ) {
    return new ProviderError("Gemini rejected the server-side API key (API_KEY_INVALID).", {
      code: "invalid_api_key",
      retryable: false,
      httpStatus: status,
      hint: "key",
    });
  }

  if (status === 401) {
    return new ProviderError("Gemini authentication failed for the server-side API key.", {
      code: "invalid_api_key",
      retryable: false,
      httpStatus: status,
      hint: "key",
    });
  }

  if (status === 403) {
    return new ProviderError("The server-side API key is not permitted to use this Gemini model.", {
      code: "permission_denied",
      retryable: false,
      httpStatus: status,
    });
  }

  if (status === 404) {
    return new ProviderError("The configured Gemini model was not found for this API version.", {
      code: "model_unavailable",
      retryable: false,
      httpStatus: status,
    });
  }

  if (status === 429) {
    const quota = combined.includes("quota") || combined.includes("resource_exhausted");
    return new ProviderError(
      quota ? "Gemini free-tier quota is exhausted." : "Gemini rate limit reached.",
      {
        code: quota ? "quota_exceeded" : "rate_limited",
        retryable: true,
        httpStatus: status,
        hint: quota ? "quota" : undefined,
      },
    );
  }

  if (status === 400) {
    const schemaRejected = /response_?schema|responseSchema|schema/i.test(combined);
    return new ProviderError(
      schemaRejected
        ? "Gemini rejected the structured-output schema; retrying in JSON mode."
        : `Gemini rejected the request (400): ${safeDetail || "invalid argument"}`,
      {
        code: schemaRejected ? "invalid_response" : "upstream_error",
        retryable: schemaRejected,
        httpStatus: status,
        hint: schemaRejected ? "schema" : undefined,
      },
    );
  }

  if (status >= 500) {
    return new ProviderError(`Gemini temporary server error (${status}).`, {
      code: "upstream_error",
      retryable: true,
      httpStatus: status,
    });
  }

  return new ProviderError(`Gemini request failed (${status}).`, {
    code: "upstream_error",
    retryable: false,
    httpStatus: status,
  });
}

interface CallOptions {
  /** Response schema; dropped automatically if the model rejects it. */
  schema: object;
}

interface CallResult {
  data: unknown;
  model: string;
  latencyMs: number;
}

async function callGeminiJson(
  system: string,
  user: string,
  options: CallOptions,
  useSchema = true,
): Promise<CallResult> {
  const cfg = readGeminiConfig();
  if (!cfg.configured || !cfg.apiKey) {
    throw new ProviderError(
      "Server-side AI key is not configured. Set the key in the server environment and redeploy.",
      { code: "missing_api_key", retryable: false, hint: "key" },
    );
  }

  const model = cfg.model;
  const url = `${GEMINI_BASE}/models/${encodeURIComponent(model)}:generateContent`;
  const timeoutMs = resolveTimeoutMs();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const startedAt = Date.now();

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // Key travels only in this server-side header — never the URL or body.
        "x-goog-api-key": cfg.apiKey,
      },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: user }] }],
        systemInstruction: { parts: [{ text: system }] },
        generationConfig: {
          temperature: 0.2,
          responseMimeType: "application/json",
          ...(useSchema ? { responseSchema: options.schema } : {}),
        },
      }),
    });
  } catch (err) {
    const aborted =
      (err instanceof Error && (err.name === "AbortError" || err.name === "TimeoutError")) ||
      (err instanceof DOMException && err.name === "AbortError");
    throw new ProviderError(
      aborted ? "Gemini request timed out." : "Could not reach the Gemini API from the server.",
      {
        code: aborted ? "timeout" : "network_error",
        retryable: true,
      },
    );
  } finally {
    clearTimeout(timer);
  }

  const latencyMs = Date.now() - startedAt;

  if (!res.ok) {
    let bodyText = "";
    try {
      bodyText = await res.text();
    } catch {
      bodyText = "";
    }
    const error = classifyGeminiHttpError(res.status, bodyText, cfg.apiKey);
    console.warn("[gemini] upstream request failed", {
      code: error.code,
      httpStatus: res.status,
      model,
      latencyMs,
    });
    throw error;
  }

  let payload: GeminiSuccess;
  try {
    payload = (await res.json()) as GeminiSuccess;
  } catch {
    throw new ProviderError("Gemini returned unparseable transport JSON.", {
      code: "invalid_response",
      retryable: true,
    });
  }

  if (payload.promptFeedback?.blockReason) {
    throw new ProviderError("Gemini blocked this request due to safety settings.", {
      code: "invalid_response",
      retryable: false,
    });
  }

  const candidate = payload.candidates?.[0];
  const text = (candidate?.content?.parts ?? [])
    .map((p) => p.text ?? "")
    .join("")
    .trim();

  if (!text) {
    throw new ProviderError("Gemini returned an empty response.", {
      code: "invalid_response",
      retryable: true,
    });
  }

  try {
    return { data: JSON.parse(text) as unknown, model, latencyMs };
  } catch {
    throw new ProviderError("Gemini response was not valid JSON.", {
      code: "invalid_response",
      retryable: true,
    });
  }
}

/** Retry once for transient failures; recover once from schema rejection. */
async function callWithRecovery(
  system: string,
  user: string,
  schema: object,
): Promise<CallResult> {
  let schemaEnabled = true;
  let lastError: ProviderError | null = null;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      return await callGeminiJson(system, user, { schema }, schemaEnabled);
    } catch (err) {
      const error =
        err instanceof ProviderError
          ? err
          : new ProviderError("Gemini call failed unexpectedly.", {
              code: "unknown_error",
              retryable: false,
            });
      lastError = error;

      if (error.hint === "schema" && schemaEnabled) {
        schemaEnabled = false;
        continue; // retry immediately in JSON mime mode
      }
      if (!error.retryable) break;
    }
  }

  throw lastError ?? new ProviderError("Gemini call failed.", { code: "unknown_error" });
}

/** Real LLM backed by Gemini. Throws classified ProviderError on failure; the
 *  pipeline then switches to the clearly labelled rule-based fallback. */
export function geminiLLM(): LLM {
  return {
    async evaluate(input) {
      const system = buildEvaluatorSystemPrompt(input.problem);
      const user = buildEvaluatorUserPrompt(input.learnerText, {
        turn: input.turn,
        hintsGiven: input.hintsGiven,
        clarificationUsed: input.clarificationUsed,
      });
      const { data } = await callWithRecovery(system, user, EVALUATOR_RESPONSE_SCHEMA);
      const parsed = EvalResultSchema.safeParse(data);
      if (!parsed.success) {
        throw new ProviderError("Gemini evaluator output failed schema validation.", {
          code: "invalid_response",
          retryable: false,
        });
      }
      return parsed.data;
    },

    async generate(input) {
      const system = buildGeneratorSystemPrompt(input.problem);
      const user = buildGeneratorUserPrompt(input);
      const { data } = await callWithRecovery(system, user, GENERATOR_RESPONSE_SCHEMA);
      const parsed = GenResultSchema.safeParse(data);
      if (!parsed.success) {
        throw new ProviderError("Gemini generator output failed schema validation.", {
          code: "invalid_response",
          retryable: false,
        });
      }
      return parsed.data;
    },
  };
}

/**
 * Perform one real, minimal Gemini request to verify credentials end-to-end.
 * Used by POST /api/health (explicit probe) and scripts/verify-gemini.mjs.
 * Returns only safe diagnostic fields — never the key or raw upstream body.
 */
export async function probeGemini(): Promise<{
  configured: boolean;
  model: string;
  ok: boolean;
  latencyMs: number;
  code?: string;
  detail?: string;
  sample?: string;
}> {
  const cfg = readGeminiConfig();
  if (!cfg.configured) {
    return {
      configured: false,
      model: cfg.model,
      ok: false,
      latencyMs: 0,
      code: "missing_api_key",
      detail: "Server-side AI key is not configured.",
    };
  }

  const startedAt = Date.now();
  try {
    const result = await callGeminiJson(
      'You are a connectivity probe. Return only the JSON object {"ok":true}.',
      "Reply with the JSON object.",
      {
        schema: {
          type: "object",
          properties: { ok: { type: "boolean" } },
          required: ["ok"],
        },
      },
    );
    return {
      configured: true,
      model: result.model,
      ok: true,
      latencyMs: Date.now() - startedAt,
      sample: JSON.stringify(result.data).slice(0, 120),
    };
  } catch (err) {
    const error =
      err instanceof ProviderError
        ? err
        : new ProviderError("Probe failed.", { code: "unknown_error" });
    return {
      configured: true,
      model: cfg.model,
      ok: false,
      latencyMs: Date.now() - startedAt,
      code: error.code,
      // ProviderError messages are already constructed without secrets.
      detail: redactSecrets(error.message, cfg.apiKey),
    };
  }
}
