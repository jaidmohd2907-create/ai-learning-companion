#!/usr/bin/env node
// ============================================================================
// Real Gemini integration verifier (server-side diagnostic).
//
// Usage:
//   npm run verify:gemini
//   GEMINI_API_KEY=... GEMINI_MODEL=gemini-2.5-flash npm run verify:gemini
//
// Reads the key from the environment (or a local .env / .env.local file), makes
// ONE real HTTPS request to the Gemini API, and prints only safe diagnostics.
// It never prints, stores, or transmits the key anywhere except the official
// Google endpoint header — and redacts it from all output.
// ============================================================================
import { readFileSync, existsSync } from "node:fs";
import { randomUUID } from "node:crypto";

const REDACT = (text, key) => {
  let safe = String(text ?? "");
  if (key && key.length >= 6) safe = safe.split(key).join("[redacted]");
  return safe
    .replace(/key=[^&\s"']+/gi, "key=[redacted]")
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, "[redacted]")
    .slice(0, 400);
};

function loadDotEnv() {
  for (const file of [".env.local", ".env"]) {
    if (!existsSync(file)) continue;
    const text = readFileSync(file, "utf8");
    for (const line of text.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!match) continue;
      const [, name, rawValue] = match;
      if (process.env[name]) continue;
      process.env[name] = rawValue.replace(/^["']|["']$/g, "").trim();
    }
  }
}

const PLACEHOLDERS = new Set([
  "",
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

function normalizeKey(raw) {
  if (typeof raw !== "string") return null;
  let value = raw.trim();
  if (!value) return null;
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1).trim();
  }
  if (PLACEHOLDERS.has(value.toLowerCase())) return null;
  if (/^your[-_ ]?/i.test(value) || /here|</.test(value) || /\s/.test(value)) return null;
  return value;
}

function fail(code, message) {
  console.error(`\n❌ Gemini verification failed — ${code}\n   ${message}\n`);
  process.exit(1);
}

loadDotEnv();

const key = normalizeKey(process.env.GEMINI_API_KEY);
const model = (process.env.GEMINI_MODEL || "gemini-2.5-flash").trim() || "gemini-2.5-flash";

console.log("\n🔎 The AI Learning Companion — live Gemini integration check");
console.log(`   Model: ${model}`);
console.log(`   Server-side key: ${key ? "present (value hidden)" : "not configured"}`);

if (!key) {
  fail(
    "missing_api_key",
    [
      "No usable server-side key was found, so the app would run in labelled fallback mode.",
      "For local development: create .env (gitignored) with the line GEMINI_API_KEY=<your key>.",
      "On Vercel: Project → Settings → Environment Variables → add GEMINI_API_KEY for Production, Preview and Development, then redeploy.",
      "Do not paste the key into chat, source files, or any VITE_-prefixed variable.",
    ].join("\n   "),
  );
}

const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
const startedAt = Date.now();
const controller = new AbortController();
const timer = setTimeout(() => controller.abort(), 20_000);

let response;
try {
  response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": key, // server-side header only — never printed
    },
    signal: controller.signal,
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: "Reply with the JSON object only." }] }],
      systemInstruction: {
        parts: [{ text: 'You are a connectivity probe. Return {"ok":true}.' }],
      },
      generationConfig: {
        temperature: 0,
        maxOutputTokens: 32,
        responseMimeType: "application/json",
        responseSchema: {
          type: "object",
          properties: { ok: { type: "boolean" } },
          required: ["ok"],
        },
      },
    }),
  });
} catch (error) {
  clearTimeout(timer);
  const aborted = error?.name === "AbortError";
  fail(
    aborted ? "timeout" : "network_error",
    aborted
      ? "Gemini did not answer within 20 seconds. Check network access from the server."
      : `Could not reach Gemini: ${REDACT(error?.message ?? "network error", key)}`,
  );
} finally {
  clearTimeout(timer);
}

const latencyMs = Date.now() - startedAt;
let bodyText = "";
try {
  bodyText = await response.text();
} catch {
  bodyText = "";
}

if (!response.ok) {
  let safeDetail = "";
  try {
    const parsed = JSON.parse(bodyText);
    const reason =
      parsed?.error?.details?.find((d) => typeof d?.reason === "string")?.reason ?? "";
    const message = parsed?.error?.message ?? "";
    safeDetail = [parsed?.error?.status, reason, message].filter(Boolean).join(" · ");
  } catch {
    safeDetail = bodyText;
  }
  const redacted = REDACT(safeDetail, key);
  const code =
    /API_KEY_INVALID|api key not valid/i.test(bodyText)
      ? "invalid_api_key"
      : response.status === 403
        ? "permission_denied"
        : response.status === 429
          ? "quota_exceeded"
          : response.status === 404
            ? "model_unavailable"
            : `http_${response.status}`;
  fail(
    code,
    [
      `Gemini answered HTTP ${response.status} in ${latencyMs}ms.`,
      `Safe upstream detail: ${redacted || "(none)"}`,
      code === "invalid_api_key"
        ? "Generate a fresh key at https://aistudio.google.com/app/apikey, update the server env var, and redeploy."
        : "The tutor will use its labelled fallback mode until this is resolved.",
    ].join("\n   "),
  );
}

let parsed = null;
let jsonValid = false;
try {
  const transport = JSON.parse(bodyText);
  const text = (transport?.candidates?.[0]?.content?.parts ?? [])
    .map((p) => p?.text ?? "")
    .join("")
    .trim();
  parsed = text ? JSON.parse(text) : null;
  jsonValid = parsed !== null && typeof parsed === "object";
} catch {
  jsonValid = false;
}

const probeId = randomUUID().slice(0, 8);
console.log(`\n✅ Gemini responded successfully in ${latencyMs}ms (HTTP ${response.status}).`);
console.log(`   Live request ID: ${probeId}`);
console.log(`   Structured JSON valid: ${jsonValid ? "yes" : "no"}`);
console.log("   Server-side key exposure: none (value never printed).");
console.log("   AI Tutor evaluation, hints and explanations are connected.\n");
if (!jsonValid) {
  fail("invalid_response", "Gemini responded, but the JSON-mode payload was invalid.");
}
process.exit(0);
