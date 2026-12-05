// Client-side API wrapper. Primary path: POST /api/turn (serverless, holds the
// Gemini key). If the server is unreachable (e.g. the static build is served
// without the API), we degrade to a clearly-labelled offline fallback that runs
// the same pipeline in-browser with the rule-based evaluator (llm = null).
import { runTurn } from "./engine/pipeline";
import type { ActiveProblem, ApiResponse, TutorState } from "./shared/types";

export interface ServerReply {
  status: number;
  data: (ApiResponse & { token?: string; error?: string; retryAfter?: number }) | null;
}

export async function submitTurnServer(args: {
  message: string;
  showSolution: boolean;
  token: string | null;
  problem?: ActiveProblem;
}): Promise<ServerReply> {
  const res = await fetch("/api/turn", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: args.message,
      showSolution: args.showSolution,
      token: args.token,
      ...(args.token === null && args.problem ? { problem: args.problem } : {}),
    }),
  });
  let data: ServerReply["data"] = null;
  try {
    data = (await res.json()) as ServerReply["data"];
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

export interface AiHealthReport {
  ok: boolean;
  ai?: {
    provider: string;
    model: string;
    configured: boolean;
    keyFormatOk: boolean;
    status?: string;
    reachable?: boolean;
    probe?: { ok: boolean; code: string | null; latencyMs: number };
  };
  error?: string;
}

/** Safe server-side AI configuration check. Never returns key material. */
export async function fetchAiHealth(probe = false): Promise<AiHealthReport | null> {
  try {
    const res = await fetch(`/api/health${probe ? "?probe=1" : ""}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as AiHealthReport;
  } catch {
    return null;
  }
}

export async function submitTurnOffline(
  state: TutorState | null,
  message: string,
  showSolution: boolean,
  problem?: ActiveProblem,
): Promise<{ state: TutorState; response: ApiResponse }> {
  const { state: newState, response } = await runTurn(
    { state, message, showSolution, ...(state === null && problem ? { problem } : {}) },
    null,
  );
  return { state: newState, response };
}
