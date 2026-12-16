import { describe, expect, it } from "vitest";

import { checkRate, PER_VISITOR_PER_HOUR, SITE_PER_DAY, type CounterStore } from "./rate-limit";

function memoryStore(): CounterStore & { counts: Map<string, number> } {
  const counts = new Map<string, number>();

  return {
    counts,
    async hit(key) {
      const next = (counts.get(key) ?? 0) + 1;
      counts.set(key, next);
      return next;
    },
  };
}

const now = new Date("2026-12-16T10:15:00Z");

describe("checkRate", () => {
  it("allows a visitor up to the hourly limit", async () => {
    const store = memoryStore();

    for (let i = 0; i < PER_VISITOR_PER_HOUR; i++) {
      await expect(checkRate(store, "1.1.1.1", now)).resolves.toEqual({ ok: true });
    }
    await expect(checkRate(store, "1.1.1.1", now)).resolves.toEqual({ ok: false, scope: "visitor" });
    await expect(checkRate(store, "2.2.2.2", now)).resolves.toEqual({ ok: true });
  });

  it("caps the whole site per day", async () => {
    const store = memoryStore();
    store.counts.set("portfolio:ask:site:2026-12-16", SITE_PER_DAY);

    await expect(checkRate(store, "3.3.3.3", now)).resolves.toEqual({ ok: false, scope: "site" });
  });
});
