// HMAC-signed state tokens. Serverless functions are stateless, so the run
// state travels to the client as an opaque, tamper-proof token and is verified
// on every request. The secret never leaves the server.
import crypto from "node:crypto";
import { TutorStateSchema } from "../../src/engine/schemas";
import type { TutorState } from "../../src/shared/types";

export class TokenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TokenError";
  }
}

const TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

function secret(): string {
  const s = process.env.STATE_SECRET;
  if (!s) {
    // Dev-only fallback; production must set STATE_SECRET (see .env.example / README).
    return "dev-only-insecure-state-secret-do-not-use-in-prod";
  }
  return s;
}

const b64u = (buf: Buffer | string) => Buffer.from(buf).toString("base64url");

export function signState(state: TutorState, now = Date.now()): string {
  const payload = { ...state, iat: now, exp: now + TTL_MS };
  const body = b64u(JSON.stringify(payload));
  const sig = b64u(crypto.createHmac("sha256", secret()).update(body).digest());
  return `${body}.${sig}`;
}

export function verifyState(token: string, now = Date.now()): TutorState {
  if (typeof token !== "string" || token.length > 20000) throw new TokenError("malformed token");
  const parts = token.split(".");
  if (parts.length !== 2) throw new TokenError("malformed token");
  const [body, sig] = parts;
  const expected = b64u(crypto.createHmac("sha256", secret()).update(body).digest());
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) throw new TokenError("bad signature");
  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    throw new TokenError("bad payload");
  }
  if (typeof payload.exp !== "number" || payload.exp < now) throw new TokenError("token expired");
  const { iat: _iat, exp: _exp, ...state } = payload;
  return TutorStateSchema.parse(state); // throws on tampered shape
}
