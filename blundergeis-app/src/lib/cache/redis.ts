import { Redis } from "@upstash/redis";

let client: Redis | null = null;

function getRedis(): Redis {
  if (client) return client;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url) throw new Error("Missing env var: UPSTASH_REDIS_REST_URL");
  if (!token) throw new Error("Missing env var: UPSTASH_REDIS_REST_TOKEN");
  client = new Redis({ url, token });
  return client;
}

// The check runs on first use, not on import, so `next build` works without env vars.
export const redis = new Proxy({} as Redis, {
  get(_target, prop) {
    const c = getRedis();
    const value = Reflect.get(c, prop, c);
    return typeof value === "function" ? value.bind(c) : value;
  },
});
