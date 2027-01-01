import { sql } from "drizzle-orm";
import { db } from "./db";

type Bucket = { count: number; resetAt: number };

export type RateLimitResult = {
  ok: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
};

const memory = new Map<string, Bucket>();

const DB_RETRY_AFTER_MS = 30_000;
const SWEEP_INTERVAL_MS = 60_000;

let dbDisabledUntil = 0;
let lastSweepAt = 0;

function memoryRateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  const bucket = memory.get(key);

  if (!bucket || bucket.resetAt <= now) {
    memory.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, limit, remaining: limit - 1, retryAfterSeconds: 0 };
  }

  bucket.count += 1;
  if (bucket.count > limit) {
    return {
      ok: false,
      limit,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }

  return { ok: true, limit, remaining: limit - bucket.count, retryAfterSeconds: 0 };
}

function trimMemory(now: number) {
  if (memory.size < 10_000) return;
  for (const [key, bucket] of memory) {
    if (bucket.resetAt <= now) memory.delete(key);
  }
}

async function sweepExpiredBuckets() {
  const now = Date.now();
  if (now - lastSweepAt < SWEEP_INTERVAL_MS) return;
  lastSweepAt = now;
  await db.execute(sql`delete from rate_limit_buckets where reset_at < now() - interval '1 hour'`);
}

export async function rateLimit(
  key: string,
  limit = 20,
  windowMs = 60_000,
): Promise<RateLimitResult> {
  const now = Date.now();

  if (now < dbDisabledUntil) {
    trimMemory(now);
    return memoryRateLimit(key, limit, windowMs);
  }

  try {
    const resetAt = new Date(now + windowMs);
    const result = (await db.execute(sql`
      insert into rate_limit_buckets (key, count, reset_at, updated_at)
      values (${key}, 1, ${resetAt}, now())
      on conflict (key) do update set
        count = case when rate_limit_buckets.reset_at <= now() then 1 else rate_limit_buckets.count + 1 end,
        reset_at = case when rate_limit_buckets.reset_at <= now() then excluded.reset_at else rate_limit_buckets.reset_at end,
        updated_at = now()
      returning count, reset_at
    `)) as unknown as { rows?: Array<{ count: number | string; reset_at: string | Date }> };

    const row = result.rows?.[0];
    if (!row) throw new Error("rate limit upsert returned no row");

    void sweepExpiredBuckets().catch(() => {});

    const count = Number(row.count);
    const resetAtMs = new Date(row.reset_at).getTime();

    if (count > limit) {
      return {
        ok: false,
        limit,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil((resetAtMs - Date.now()) / 1000)),
      };
    }

    return { ok: true, limit, remaining: Math.max(0, limit - count), retryAfterSeconds: 0 };
  } catch (err) {
    dbDisabledUntil = Date.now() + DB_RETRY_AFTER_MS;
    console.error(
      "[rate-limit] database unavailable, using in-memory fallback:",
      err instanceof Error ? err.message : err,
    );
    trimMemory(now);
    return memoryRateLimit(key, limit, windowMs);
  }
}

export function resetRateLimits() {
  memory.clear();
  dbDisabledUntil = 0;
  lastSweepAt = 0;
}

export function clientKey(req: Request, scope: string) {
  const h = req.headers;
  const fwd = h.get("x-forwarded-for");
  const ip = fwd ? fwd.split(",")[0]!.trim() : h.get("x-real-ip") ?? "unknown";
  return `${scope}:${ip}`;
}
