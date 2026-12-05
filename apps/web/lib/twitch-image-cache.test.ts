import { expect, test } from "bun:test";
import { createTwitchImageCache } from "./twitch-image-cache";

test("shares concurrent image requests, caches successes and retries failures", async () => {
  const cache = createTwitchImageCache();
  let calls = 0;
  const load = async () => { calls++; await Promise.resolve(); return { bytes: new Uint8Array([1, 2]), type: "image/jpeg" }; };
  const [a, b] = await Promise.all([cache.get("preview:a", 1000, load), cache.get("preview:a", 1000, load)]);
  expect(a).toEqual(b);
  await cache.get("preview:a", 1000, load);
  expect(calls).toBe(1);
  await expect(cache.get("preview:b", 1000, async () => { throw new Error("offline"); })).rejects.toThrow();
  await cache.get("preview:b", 1000, load);
  expect(calls).toBe(2);
});
