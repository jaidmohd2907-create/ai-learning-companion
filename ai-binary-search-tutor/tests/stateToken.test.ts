import { beforeAll, describe, expect, it } from "vitest";
import { signState, TokenError, verifyState } from "../api/_lib/stateToken";
import { freshState } from "../src/engine/decisionEngine";
import type { TutorState } from "../src/shared/types";

beforeAll(() => {
  process.env.STATE_SECRET = "test-secret-123";
});

const sampleState = (): TutorState => ({
  ...freshState(),
  turn: 2,
  hintsGiven: 1,
  history: [{ role: "learner", text: "hello" }],
});

describe("HMAC-signed state token", () => {
  it("sign/verify round-trips the state", () => {
    const token = signState(sampleState());
    expect(verifyState(token)).toEqual(sampleState());
  });

  it("rejects a tampered payload", () => {
    const token = signState(sampleState());
    const [body, sig] = token.split(".");
    const payload = JSON.parse(Buffer.from(body, "base64url").toString());
    payload.turn = 1; // attacker tries to reset the turn counter
    payload.hintsGiven = 0;
    const forged = `${Buffer.from(JSON.stringify(payload)).toString("base64url")}.${sig}`;
    expect(() => verifyState(forged)).toThrow(TokenError);
  });

  it("rejects a token signed with a different secret", () => {
    const token = signState(sampleState());
    process.env.STATE_SECRET = "another-secret";
    expect(() => verifyState(token)).toThrow(TokenError);
    process.env.STATE_SECRET = "test-secret-123";
  });

  it("rejects expired tokens", () => {
    const now = Date.now();
    const token = signState(sampleState(), now - 3 * 60 * 60 * 1000); // signed 3h ago, TTL 2h
    expect(() => verifyState(token, now)).toThrow(/expired/);
  });

  it("rejects malformed tokens", () => {
    expect(() => verifyState("not-a-token")).toThrow(TokenError);
    expect(() => verifyState("a.b.c")).toThrow(TokenError);
    expect(() => verifyState("")).toThrow(TokenError);
  });

  it("rejects structurally invalid (but correctly signed) state", () => {
    const token = signState(sampleState());
    const [body, sig] = token.split(".");
    const payload = JSON.parse(Buffer.from(body, "base64url").toString());
    payload.turn = 99; // outside schema range
    const crypto = require("node:crypto");
    const forgedBody = Buffer.from(JSON.stringify(payload)).toString("base64url");
    const forgedSig = crypto
      .createHmac("sha256", "test-secret-123")
      .update(forgedBody)
      .digest("base64url");
    expect(() => verifyState(`${forgedBody}.${forgedSig}`)).toThrow();
  });
});
