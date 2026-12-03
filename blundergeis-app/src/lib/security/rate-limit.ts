import type { NextRequest } from "next/server";
import { redis } from "@/lib/cache";

// ---------------------------------------------------------------------------
// Simple fixed-window rate limit per client IP, stored in Upstash Redis.
// Note: x-forwarded-for is only trustworthy behind a proxy that sets it
// (for example Vercel). Without such a proxy, a client can fake it.
// ---------------------------------------------------------------------------

export function clientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  return first || req.headers.get("x-real-ip") || "unknown";
}

/** Returns true when the request is allowed, false when the limit is hit. */
export async function rateLimit(
  name: string,
  ip: string,
  limit: number,
  windowSeconds: number
): Promise<boolean> {
  const windowId = Math.floor(Date.now() / 1000 / windowSeconds);
  const key = `rl:${name}:${ip}:${windowId}`;
  const count = await redis.incr(key);
  if (count === 1) await redis.expire(key, windowSeconds);
  return count <= limit;
}
