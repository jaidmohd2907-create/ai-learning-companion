// Input sanitization shared by the API and the offline fallback path.

export const MAX_MESSAGE_LENGTH = 1000;

// C0 control chars + DEL, keeping tab (\x09), LF (\x0A), CR (\x0D).
const CONTROL_CHARS = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g;

/** Strip control characters (keep \n, \t, \r) and cap the length. */
export function sanitizeMessage(input: unknown): string {
  const raw = typeof input === "string" ? input : String(input ?? "");
  const cleaned = raw.replace(CONTROL_CHARS, "");
  return cleaned.slice(0, MAX_MESSAGE_LENGTH);
}
