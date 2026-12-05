import { afterEach, describe, expect, it, vi } from "vitest";
import { normalizeApiKey, publicAiConfig, readGeminiConfig, resolveTimeoutMs } from "../api/_lib/config";
import { geminiLLM, probeGemini } from "../api/_lib/gemini";
import healthHandler from "../api/health";
import turnHandler from "../api/turn";
import { ProviderError } from "../src/engine/llm";
import { AI_FAILURE_MESSAGES, describeAiFailure, isAiDegraded, shortAiLabel } from "../src/shared/aiStatus";
import { CORRECT_TRACE } from "./samples";

const KEY = "AIzaFAKE_TEST_KEY_1234567890abcdefghij";

const validEval = {
  intent: "attempt",
  checklist: {
    initialLowHigh: true,
    midSequence: true,
    lowHighUpdates: true,
    finalIndex: true,
    midCount: true,
  },
  missingInfo: false,
  misconception: null,
  misconceptionTag: null,
  understandingEvidence: "The learner traced the search correctly.",
};

const validGen = {
  message: "Excellent — that is a complete, correct trace!",
  evidence: "You included every required part of the trace.",
  nextStep: "Try tracing an absent target.",
};

function okResponse(data: unknown): Response {
  return new Response(
    JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(data) }] } }] }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}

function errorResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const INVALID_KEY_BODY = {
  error: {
    code: 400,
    message: "API key not valid. Please pass a valid API key.",
    status: "INVALID_ARGUMENT",
    details: [{ reason: "API_KEY_INVALID", domain: "googleapis.com" }],
  },
};

function stubFetch(impl: (url: string, init: RequestInit) => Promise<Response>) {
  const spy = vi.fn(impl);
  vi.stubGlobal("fetch", spy);
  return spy;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("server-side Gemini configuration", () => {
  it("normalizes keys, strips wrapping quotes, and rejects placeholders", () => {
    expect(normalizeApiKey(`  "${KEY}"  `)).toBe(KEY);
    expect(normalizeApiKey("your-gemini-api-key-here")).toBeNull();
    expect(normalizeApiKey("YOUR_API_KEY_HERE")).toBeNull();
    expect(normalizeApiKey("")).toBeNull();
    expect(normalizeApiKey(undefined)).toBeNull();
    expect(normalizeApiKey("AIza key with spaces")).toBeNull();
  });

  it("reports configuration and model without exposing the key", () => {
    vi.stubEnv("GEMINI_API_KEY", KEY);
    vi.stubEnv("GEMINI_MODEL", "gemini-2.5-flash");
    const cfg = readGeminiConfig();
    expect(cfg.configured).toBe(true);
    expect(cfg.apiKey).toBe(KEY);
    expect(cfg.model).toBe("gemini-2.5-flash");
    const safe = JSON.stringify(publicAiConfig());
    expect(safe).not.toContain(KEY);
    expect(safe).not.toContain("apiKey");
  });

  it("defaults the model and treats placeholder values as missing", () => {
    vi.stubEnv("GEMINI_API_KEY", "your_api_key_here");
    delete process.env.GEMINI_MODEL;
    const cfg = readGeminiConfig();
    expect(cfg.configured).toBe(false);
    expect(cfg.model).toBe("gemini-2.5-flash");
    expect(cfg.reason).toBe("placeholder");
  });

  it("clamps the timeout to a safe range", () => {
    expect(resolveTimeoutMs({} as NodeJS.ProcessEnv)).toBe(12_000);
    expect(resolveTimeoutMs({ GEMINI_TIMEOUT_MS: "50" } as NodeJS.ProcessEnv)).toBe(4_000);
    expect(resolveTimeoutMs({ GEMINI_TIMEOUT_MS: "999999" } as NodeJS.ProcessEnv)).toBe(14_000);
  });
});

describe("Gemini client error handling (fetch mocked)", () => {
  it("fails fast with missing_api_key and never calls the network", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const spy = stubFetch(async () => okResponse(validEval));
    await expect(
      geminiLLM().evaluate({ learnerText: "trace", turn: 1, hintsGiven: 0, clarificationUsed: false }),
    ).rejects.toMatchObject({ code: "missing_api_key" });
    expect(spy).not.toHaveBeenCalled();
  });

  it("classifies an invalid key (400 API_KEY_INVALID) without retrying or leaking the key", async () => {
    vi.stubEnv("GEMINI_API_KEY", KEY);
    const spy = stubFetch(async () => errorResponse(400, INVALID_KEY_BODY));
    const error = await geminiLLM()
      .evaluate({ learnerText: "trace", turn: 1, hintsGiven: 0, clarificationUsed: false })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ProviderError);
    expect((error as ProviderError).code).toBe("invalid_api_key");
    expect((error as ProviderError).retryable).toBe(false);
    expect(spy).toHaveBeenCalledTimes(1);
    expect((error as Error).message).not.toContain(KEY);
  });

  it("retries a 429 rate limit once and succeeds", async () => {
    vi.stubEnv("GEMINI_API_KEY", KEY);
    let calls = 0;
    const spy = stubFetch(async () => {
      calls += 1;
      if (calls === 1) {
        return errorResponse(429, {
          error: { code: 429, status: "RESOURCE_EXHAUSTED", message: "Quota exceeded" },
        });
      }
      return okResponse(validEval);
    });
    const result = await geminiLLM().evaluate({
      learnerText: "trace",
      turn: 1,
      hintsGiven: 0,
      clarificationUsed: false,
    });
    expect(result.intent).toBe("attempt");
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it("gives up after one retry on repeated 5xx errors", async () => {
    vi.stubEnv("GEMINI_API_KEY", KEY);
    const spy = stubFetch(async () => errorResponse(503, { error: { status: "UNAVAILABLE" } }));
    await expect(
      geminiLLM().evaluate({ learnerText: "trace", turn: 1, hintsGiven: 0, clarificationUsed: false }),
    ).rejects.toMatchObject({ code: "upstream_error" });
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it("retries malformed JSON once then succeeds", async () => {
    vi.stubEnv("GEMINI_API_KEY", KEY);
    let calls = 0;
    stubFetch(async () => {
      calls += 1;
      if (calls === 1) {
        return new Response(
          JSON.stringify({ candidates: [{ content: { parts: [{ text: "not-json{" }] } }] }),
          { status: 200 },
        );
      }
      return okResponse(validEval);
    });
    const result = await geminiLLM().evaluate({
      learnerText: "trace",
      turn: 1,
      hintsGiven: 0,
      clarificationUsed: false,
    });
    expect(result.intent).toBe("attempt");
    expect(calls).toBe(2);
  });

  it("reports invalid_response when Gemini's JSON fails zod validation", async () => {
    vi.stubEnv("GEMINI_API_KEY", KEY);
    const spy = stubFetch(async () => okResponse({ intent: "attempt" }));
    await expect(
      geminiLLM().evaluate({ learnerText: "trace", turn: 1, hintsGiven: 0, clarificationUsed: false }),
    ).rejects.toMatchObject({ code: "invalid_response" });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("recovers once when the model rejects responseSchema", async () => {
    vi.stubEnv("GEMINI_API_KEY", KEY);
    const bodies: Record<string, unknown>[] = [];
    stubFetch(async (_url, init) => {
      const body = JSON.parse(String(init.body)) as Record<string, unknown>;
      bodies.push(body);
      if (bodies.length === 1) {
        return errorResponse(400, {
          error: {
            code: 400,
            status: "INVALID_ARGUMENT",
            message: "response_schema is not supported for this model",
          },
        });
      }
      return okResponse(validGen);
    });
    const result = await geminiLLM().generate({
      action: "summary",
      learnerText: "trace",
      eval: null,
      turn: 1,
      history: [],
    });
    expect(result.message).toContain("Excellent");
    expect(bodies).toHaveLength(2);
    const firstConfig = bodies[0].generationConfig as Record<string, unknown>;
    const secondConfig = bodies[1].generationConfig as Record<string, unknown>;
    expect(firstConfig.responseSchema).toBeDefined();
    expect(secondConfig.responseSchema).toBeUndefined();
    expect(secondConfig.responseMimeType).toBe("application/json");
  });

  it("times out via AbortController and reports a timeout code", async () => {
    vi.useFakeTimers();
    vi.stubEnv("GEMINI_API_KEY", KEY);
    const spy = stubFetch(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          const signal = init.signal;
          signal?.addEventListener("abort", () => {
            const err = new Error("aborted");
            err.name = "AbortError";
            reject(err);
          });
        }),
    );

    const pending = geminiLLM().evaluate({
      learnerText: "trace",
      turn: 1,
      hintsGiven: 0,
      clarificationUsed: false,
    });
    const assertion = expect(pending).rejects.toMatchObject({ code: "timeout" });

    // First attempt hits the 20s default AbortController timeout.
    await vi.advanceTimersByTimeAsync(21_000);
    // The retry does the same, then the classified error surfaces.
    await vi.advanceTimersByTimeAsync(21_000);

    await assertion;
    expect(spy).toHaveBeenCalledTimes(2); // one retry
  });

  it("sends the key only in a server-side header and keeps learner text delimited", async () => {
    vi.stubEnv("GEMINI_API_KEY", KEY);
    let captured: { url: string; init: RequestInit } | null = null;
    stubFetch(async (url, init) => {
      captured = { url, init };
      return okResponse(validEval);
    });
    await geminiLLM().evaluate({
      learnerText: "my trace is low=0 high=8",
      turn: 1,
      hintsGiven: 0,
      clarificationUsed: false,
    });
    expect(captured).not.toBeNull();
    const { url, init } = captured!;
    const headers = init.headers as Record<string, string>;
    const body = String(init.body);
    expect(headers["x-goog-api-key"]).toBe(KEY);
    expect(url).not.toContain(KEY);
    expect(body).not.toContain(KEY);
    expect(body).toContain("<learner_input>");
    expect(body).toContain("my trace is low=0 high=8");
    expect(body).toContain("systemInstruction");
    expect(body).toContain("responseSchema");
  });

  it("probeGemini reports missing configuration without making a request", async () => {
    vi.stubEnv("GEMINI_API_KEY", "your_api_key_here");
    const spy = stubFetch(async () => okResponse({ ok: true }));
    const probe = await probeGemini();
    expect(probe.configured).toBe(false);
    expect(probe.ok).toBe(false);
    expect(probe.code).toBe("missing_api_key");
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("AI status helpers (client-safe)", () => {
  it("has a friendly message for every failure code with no env names or key patterns", () => {
    for (const [code, message] of Object.entries(AI_FAILURE_MESSAGES)) {
      expect(message.length).toBeGreaterThan(10);
      expect(message).not.toContain("GEMINI");
      expect(message).not.toContain("AIza");
      expect(message.toLowerCase()).not.toContain("api_key");
      expect(code).toBeTruthy();
    }
  });

  it("derives short labels and degraded state", () => {
    expect(shortAiLabel({ provider: "gemini", model: "gemini-2.5-flash", status: "ok" })).toBe("Gemini live");
    expect(shortAiLabel(null)).toBe("AI ready");
    expect(shortAiLabel({ provider: "gemini", model: "m", status: "fallback", code: "missing_api_key" })).toContain(
      "no AI key",
    );
    expect(isAiDegraded({ provider: "gemini", model: "m", status: "ok" })).toBe(false);
    expect(isAiDegraded(null)).toBe(false); // unknown ≠ degraded
    expect(describeAiFailure("invalid_api_key")).toContain("Gemini");
  });
});

type MockRes = {
  statusCode: number;
  payload: Record<string, unknown> | null;
  headers: Record<string, string>;
};

function makeRes(): { res: unknown; out: MockRes } {
  const out: MockRes = { statusCode: 0, payload: null, headers: {} };
  const res = {
    status(code: number) {
      out.statusCode = code;
      return res;
    },
    json(payload: Record<string, unknown>) {
      out.payload = payload;
      return res;
    },
    setHeader(name: string, value: string) {
      out.headers[name] = value;
      return res;
    },
  };
  return { res, out };
}

let ipCounter = 0;
function nextIp(): string {
  ipCounter += 1;
  return `203.0.113.${ipCounter}`;
}

async function callTurn(body: Record<string, unknown>) {
  const { res, out } = makeRes();
  await turnHandler(
    { method: "POST", headers: { "x-forwarded-for": nextIp() }, body } as never,
    res as never,
  );
  return out;
}

describe("POST /api/turn with Gemini", () => {
  it("returns a live Gemini tutor turn and never exposes the key", async () => {
    vi.stubEnv("GEMINI_API_KEY", KEY);
    vi.stubEnv("GEMINI_MODEL", "gemini-2.5-flash");
    vi.stubEnv("STATE_SECRET", "test-state-secret");
    let calls = 0;
    stubFetch(async () => {
      calls += 1;
      return calls === 1 ? okResponse(validEval) : okResponse(validGen);
    });

    const out = await callTurn({ message: CORRECT_TRACE });
    expect(out.statusCode).toBe(200);
    expect(out.payload?.ok).toBe(true);
    const ai = out.payload?.ai as Record<string, unknown>;
    expect(ai.status).toBe("ok");
    expect(ai.provider).toBe("gemini");
    expect(ai.model).toBe("gemini-2.5-flash");
    expect(typeof out.payload?.token).toBe("string");
    expect(out.headers["Cache-Control"]).toContain("no-store");
    const serialized = JSON.stringify(out.payload);
    expect(serialized).not.toContain(KEY);
    expect(serialized).not.toContain("x-goog-api-key");
  });

  it("stays fully functional with fallback tutoring when no key is configured", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("STATE_SECRET", "test-state-secret");
    const spy = stubFetch(async () => okResponse(validEval));

    const out = await callTurn({ message: CORRECT_TRACE });
    expect(out.statusCode).toBe(200);
    expect(out.payload?.ok).toBe(true);
    const ai = out.payload?.ai as Record<string, unknown>;
    expect(ai.status).toBe("fallback");
    expect(ai.code).toBe("missing_api_key");
    expect(String(ai.message)).toMatch(/fallback/i);
    expect(spy).not.toHaveBeenCalled(); // no network call without a key
    expect(JSON.stringify(out.payload)).not.toContain(KEY);
  });

  it("surfaces an invalid key as a fallback reason without leaking credentials", async () => {
    vi.stubEnv("GEMINI_API_KEY", KEY);
    vi.stubEnv("STATE_SECRET", "test-state-secret");
    stubFetch(async () => errorResponse(400, INVALID_KEY_BODY));

    const out = await callTurn({ message: CORRECT_TRACE });
    const ai = out.payload?.ai as Record<string, unknown>;
    expect(out.statusCode).toBe(200);
    expect(ai.status).toBe("fallback");
    expect(ai.code).toBe("invalid_api_key");
    expect(JSON.stringify(out.payload)).not.toContain(KEY);
  });
});

describe("GET /api/health", () => {
  async function callHealth(query: Record<string, string> = {}) {
    const { res, out } = makeRes();
    await healthHandler({ method: "GET", headers: {}, query } as never, res as never);
    return out;
  }

  it("reports missing configuration without leaking anything", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const out = await callHealth();
    expect(out.statusCode).toBe(200);
    const ai = out.payload?.ai as Record<string, unknown>;
    expect(ai.configured).toBe(false);
    expect(ai.status).toBe("missing");
    expect(out.headers["Cache-Control"]).toContain("no-store");
    expect(JSON.stringify(out.payload)).not.toContain("apiKey");
  });

  it("reports configured status for a present key", async () => {
    vi.stubEnv("GEMINI_API_KEY", KEY);
    const out = await callHealth();
    const ai = out.payload?.ai as Record<string, unknown>;
    expect(ai.configured).toBe(true);
    expect(JSON.stringify(out.payload)).not.toContain(KEY);
  });

  it("reports a live probe result with ?probe=1", async () => {
    vi.stubEnv("GEMINI_API_KEY", KEY);
    stubFetch(async () => okResponse({ ok: true }));
    const out = await callHealth({ probe: "1" });
    const ai = out.payload?.ai as Record<string, Record<string, unknown>>;
    expect(ai.reachable).toBe(true);
    expect(ai.probe?.ok).toBe(true);
    expect(JSON.stringify(out.payload)).not.toContain(KEY);
  });
});
