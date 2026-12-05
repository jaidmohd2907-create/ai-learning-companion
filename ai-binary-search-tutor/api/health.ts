// ============================================================================
// GET /api/health — safe AI configuration diagnostics.
//
// - Reports ONLY whether a server-side key is configured (no key, no prefix,
//   no length, no environment names with values).
// - `?probe=1` performs one real, minimal Gemini request to verify the key.
//   This consumes a tiny amount of quota, so the UI uses the cheap default.
// - Never cached, never exposes credentials.
// ============================================================================
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { publicAiConfig } from "./_lib/config";
import { probeGemini } from "./_lib/gemini";
import { rateLimit } from "./_lib/rateLimit";

export const config = { runtime: "nodejs20.x" };

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store, max-age=0");

  if (req.method !== "GET") {
    return res.status(405).json({ ok: false, error: "method_not_allowed" });
  }

  const ai = publicAiConfig();
  const shouldProbe = req.query?.probe === "1" || req.query?.probe === "true";

  if (shouldProbe) {
    // A live probe consumes Gemini quota — throttle it per IP.
    const forwarded = req.headers?.["x-forwarded-for"];
    const ip = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(",")[0]?.trim() || "unknown";
    const rl = rateLimit(`probe:${ip}`);
    if (!rl.allowed) {
      return res.status(429).json({ ok: false, error: "rate_limited", retryAfter: rl.retryAfter });
    }
    const probe = await probeGemini();
    return res.status(200).json({
      ok: true,
      service: "ai-learning-companion",
      ai: { ...ai, reachable: probe.ok, probe: { ok: probe.ok, code: probe.code ?? null, latencyMs: probe.latencyMs } },
    });
  }

  return res.status(200).json({
    ok: true,
    service: "ai-learning-companion",
    ai: {
      ...ai,
      status: ai.configured ? "configured" : "missing",
    },
  });
}
