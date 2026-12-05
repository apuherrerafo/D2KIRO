import { describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createPersistentLogoLoader } from "./persistent-logo-store";

const url = "https://cdn-api.pandascore.co/images/team/image/123/logo.png";
describe("persistent team logos", () => {
  test("reuses a logo after a new loader and refreshes a changed logo", async () => {
    const dir = await mkdtemp(join(tmpdir(), "gg-logo-test-"));
    try {
      let calls = 0;
      const download = async () => { calls++; return { bytes: new Uint8Array([calls]), type: "image/png" }; };
      expect((await createPersistentLogoLoader(dir, download)(url)).bytes[0]).toBe(1);
      expect((await createPersistentLogoLoader(dir, download)(url)).bytes[0]).toBe(1);
      expect(calls).toBe(1);
      expect((await createPersistentLogoLoader(dir, download)(url.replace("logo.png", "new.png"))).bytes[0]).toBe(2);
    } finally { await rm(dir, { recursive: true, force: true }); }
  });
  test("rejects unsafe URLs before downloading", async () => {
    const load = createPersistentLogoLoader(tmpdir(), async () => { throw Error("downloaded"); });
    await expect(load("https://evil.example/images/team/image/123/logo.png")).rejects.toThrow("invalid logo URL");
  });
});
