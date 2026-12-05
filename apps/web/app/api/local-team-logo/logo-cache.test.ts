import { describe, expect, test } from "bun:test";
import { createLogoCache } from "./logo-cache";

describe("logo cache", () => {
  test("shares concurrent requests and reuses successful images", async () => {
    let calls = 0, now = 1000;
    const cache = createLogoCache(async () => { calls++; await Promise.resolve(); return { bytes: new Uint8Array([1]), type: "image/png" }; }, () => now);
    const [a, b] = await Promise.all([cache.get("a"), cache.get("a")]);
    expect(a).toEqual(b); expect(calls).toBe(1);
    await cache.get("a"); expect(calls).toBe(1);
    now += 3600_001; await cache.get("a"); expect(calls).toBe(2);
  });
  test("does not cache failures", async () => {
    let calls = 0;
    const cache = createLogoCache(async () => { calls++; if (calls === 1) throw new Error("failed"); return { bytes: new Uint8Array([1]), type: "image/png" }; });
    await expect(cache.get("a")).rejects.toThrow();
    await cache.get("a"); expect(calls).toBe(2);
  });
});
