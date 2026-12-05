// ============================================================================
// POST /api/turn  — the only endpoint.
// Body: { message: string, showSolution?: boolean, token?: string }
// - No token        -> starts a fresh run (client "Start New Run").
// - Present token   -> must be a valid, unexpired HMAC-signed state token,
//                      otherwise 401 (tamper rejection).
// Response: ApiResponse & { token } — the new signed state for the next turn.
// ============================================================================
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { runTurn, EngineError } from "../src/engine/pipeline";
import { ActiveProblemSchema } from "../src/engine/schemas";
import { MAX_MESSAGE_LENGTH, sanitizeMessage } from "../src/shared/sanitize";
import type { ActiveProblem } from "../src/shared/types";
import { publicAiConfig } from "./_lib/config";
import { geminiLLM } from "./_lib/gemini";
import { rateLimit } from "./_lib/rateLimit";
import { signState, verifyState, TokenError } from "./_lib/stateToken";

export const config = { runtime: "nodejs20.x" };

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store, max-age=0");

  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "method_not_allowed" });
  }

  const forwarded = req.headers["x-forwarded-for"];
  const ip = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(",")[0]?.trim() || "unknown";
  const rl = rateLimit(ip);
  if (!rl.allowed) {
    return res.status(429).json({ ok: false, error: "rate_limited", retryAfter: rl.retryAfter });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body ?? {});
    const rawMessage = typeof body.message === "string" ? body.message : String(body.message ?? "");
    if (rawMessage.length > MAX_MESSAGE_LENGTH + 200) {
      return res.status(413).json({ ok: false, error: "message_too_long" });
    }
    const message = sanitizeMessage(rawMessage);
    const showSolution = body.showSolution === true;

    // Verify the signed state token; reject invalid/expired tokens.
    let state = null;
    if (body.token !== undefined && body.token !== null && body.token !== "") {
      try {
        state = verifyState(String(body.token));
      } catch (err) {
        if (err instanceof TokenError) {
          return res.status(401).json({ ok: false, error: "invalid_or_expired_token" });
        }
        throw err;
      }
    }

    // Validate optional problem ONLY on a fresh run (no token). On subsequent
    // turns the problem locked inside the verified HMAC state token is authoritative.
    let validatedProblem: ActiveProblem | undefined;
    if (!state && body.problem !== undefined && body.problem !== null) {
      const parsed = ActiveProblemSchema.safeParse(body.problem);
      if (!parsed.success) {
        return res.status(400).json({ ok: false, error: "invalid_problem" });
      }
      validatedProblem = parsed.data;
    }

    const aiConfig = publicAiConfig();
    if (!aiConfig.configured) {
      // Safe server-side diagnostic only: no key material is read or logged.
      console.warn("[/api/turn] server-side AI key is not configured; answering with the labelled rule-based fallback.");
    }

    const llm = geminiLLM();
    const { state: newState, response } = await runTurn(
      { state, message, showSolution, problem: validatedProblem },
      llm,
    );
    const token = signState(newState);

    // Enrich the non-secret AI metadata with the model in use. The key itself is
    // never serialized; `ai` contains only provider/model/status/reason.
    const ai =
      response.ai.provider === "gemini"
        ? { ...response.ai, model: aiConfig.model }
        : response.ai;

    return res.status(200).json({ ...response, ai, token });
  } catch (err) {
    if (err instanceof EngineError) {
      return res.status(409).json({ ok: false, error: "run_complete", message: err.message });
    }
    console.error("[/api/turn] internal error:", err);
    return res.status(500).json({ ok: false, error: "internal_error" });
  }
}
