/**
 * Minimal in-memory fixed-window rate limiter.
 *
 * Vela is a single-process, local-first application, so an in-memory map is
 * enough to slow down credential stuffing and brute-force attempts. State is
 * kept on `globalThis` so it survives dev-server hot reloads.
 */

interface Bucket {
  count: number;
  resetAt: number;
}

const globalForLimiter = globalThis as unknown as {
  __velaLimiter?: Map<string, Bucket>;
};

const buckets = (globalForLimiter.__velaLimiter ??= new Map<string, Bucket>());

function sweep(now: number) {
  if (buckets.size < 1000) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  sweep(now);

  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfter: 0 };
  }

  current.count += 1;
  if (current.count > limit) {
    return {
      ok: false,
      retryAfter: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }

  return { ok: true, retryAfter: 0 };
}

export function resetRateLimit(key: string) {
  buckets.delete(key);
}
