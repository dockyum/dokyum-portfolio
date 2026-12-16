import { Redis } from "@upstash/redis";

export const PER_VISITOR_PER_HOUR = 20;
export const SITE_PER_DAY = 400;

export type CounterStore = {
  /** Increments the key, sets its expiry on first use, returns the new value. */
  hit(key: string, ttlSeconds: number): Promise<number>;
};

export type RateDecision = { ok: true } | { ok: false; scope: "visitor" | "site" };

export async function checkRate(
  store: CounterStore,
  visitor: string,
  now: Date = new Date(),
): Promise<RateDecision> {
  const hour = now.toISOString().slice(0, 13);
  const day = now.toISOString().slice(0, 10);

  if ((await store.hit(`portfolio:ask:visitor:${visitor}:${hour}`, 3_600)) > PER_VISITOR_PER_HOUR) {
    return { ok: false, scope: "visitor" };
  }

  if ((await store.hit(`portfolio:ask:site:${day}`, 86_400)) > SITE_PER_DAY) {
    return { ok: false, scope: "site" };
  }

  return { ok: true };
}

export function createRedisCounterStore(): CounterStore {
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;

  if (!url || !token) {
    throw new Error("Ask Redis is not configured");
  }

  const redis = new Redis({ url, token });

  return {
    async hit(key, ttlSeconds) {
      const count = await redis.incr(key);

      if (count === 1) {
        await redis.expire(key, ttlSeconds);
      }

      return count;
    },
  };
}
