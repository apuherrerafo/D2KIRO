import { expect, test } from "bun:test";
import { createTwitchImageCache } from "./twitch-image-cache";

test("shares concurrent image requests and retries failures after a cooldown", async () => {
  let now = 1000;
  const cache = createTwitchImageCache(() => now);
  let calls = 0;
  const load = async () => { calls++; await Promise.resolve(); return { bytes: new Uint8Array([1, 2]), type: "image/jpeg" }; };
  const [a, b] = await Promise.all([cache.get("preview:a", 1000, load), cache.get("preview:a", 1000, load)]);
  expect(a).toEqual(b);
  await cache.get("preview:a", 1000, load);
  expect(calls).toBe(1);
  await expect(cache.get("preview:b", 1000, async () => { throw new Error("offline"); })).rejects.toThrow();
  await expect(cache.get("preview:b", 1000, load)).rejects.toThrow();
  now += 5001;
  await cache.get("preview:b", 1000, load);
  expect(calls).toBe(2);
});

test("evicts a completed image when a channel logo changes", async () => {
  const cache = createTwitchImageCache();
  const load = async () => ({ bytes: new Uint8Array([1]), type: "image/jpeg" });
  for (let i = 0; i < 8; i++) await cache.get(`channel:${i}`, 60_000, load);
  expect((await cache.get("channel:new-logo", 60_000, load)).bytes[0]).toBe(1);
});
