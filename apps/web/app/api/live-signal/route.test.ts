import { afterEach, expect, test } from "bun:test";
import { GET } from "./route";

const originalFetch = globalThis.fetch;
const vars = ["RAILWAY_ENVIRONMENT_NAME", "GGCOPILOT_STAGING_LIVE", "LIVE_SIGNAL_ORIGIN"] as const;
const before = vars.map(key => process.env[key]);
afterEach(() => {
  globalThis.fetch = originalFetch;
  vars.forEach((key, i) => { if (before[i] === undefined) delete process.env[key]; else process.env[key] = before[i]; });
});

test("staging reads the local signal but production refuses the same loopback", async () => {
  process.env.RAILWAY_ENVIRONMENT_NAME = "staging";
  process.env.GGCOPILOT_STAGING_LIVE = "1";
  delete process.env.LIVE_SIGNAL_ORIGIN;
  const now = Date.now();
  let called = "";
  globalThis.fetch = (async input => {
    called = String(input);
    return Response.json({ schema: "live-signal/v1", state: "live_reported", observedAt: new Date(now).toISOString(), expiresAt: new Date(now + 30_000).toISOString() });
  }) as typeof fetch;
  expect((await (await GET()).json()).state).toBe("live_reported");
  expect(called).toBe("http://127.0.0.1:3219/live-signal");
  process.env.RAILWAY_ENVIRONMENT_NAME = "production";
  process.env.LIVE_SIGNAL_ORIGIN = "http://127.0.0.1:3219";
  called = "";
  expect((await (await GET()).json()).state).toBe("unknown");
  expect(called).toBe("");
});
