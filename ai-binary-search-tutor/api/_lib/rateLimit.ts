// Basic per-IP rate limiting (in-memory, per serverless instance — see README
// "known limitations"). Sliding window: max 20 requests per 60 seconds.
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 20;

const hits = new Map<string, number[]>();

// Opportunistic cleanup so the map does not grow unbounded.
let lastCleanup = Date.now();
function cleanup(now: number) {
  if (now - lastCleanup < WINDOW_MS) return;
  lastCleanup = now;
  for (const [ip, arr] of hits) {
    const fresh = arr.filter((t) => now - t < WINDOW_MS);
    if (fresh.length === 0) hits.delete(ip);
    else hits.set(ip, fresh);
  }
}

export function rateLimit(ip: string, now = Date.now()): { allowed: boolean; retryAfter: number } {
  cleanup(now);
  const arr = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (arr.length >= MAX_REQUESTS) {
    const retryAfter = Math.ceil((arr[0] + WINDOW_MS - now) / 1000);
    hits.set(ip, arr);
    return { allowed: false, retryAfter: Math.max(retryAfter, 1) };
  }
  arr.push(now);
  hits.set(ip, arr);
  return { allowed: true, retryAfter: 0 };
}
