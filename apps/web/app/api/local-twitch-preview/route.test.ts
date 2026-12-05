import { afterEach, expect, test } from "bun:test";
import { GET } from "./route";

const originalFetch = globalThis.fetch;
const previousStage = process.env.RAILWAY_ENVIRONMENT_NAME;
const previousLive = process.env.GGCOPILOT_STAGING_LIVE;
afterEach(() => {
  globalThis.fetch = originalFetch;
  if (previousStage === undefined) delete process.env.RAILWAY_ENVIRONMENT_NAME; else process.env.RAILWAY_ENVIRONMENT_NAME = previousStage;
  if (previousLive === undefined) delete process.env.GGCOPILOT_STAGING_LIVE; else process.env.GGCOPILOT_STAGING_LIVE = previousLive;
});

test("shares image downloads but refuses cached images when the tournament is no longer reported", async () => {
  process.env.RAILWAY_ENVIRONMENT_NAME = "staging";
  process.env.GGCOPILOT_STAGING_LIVE = "1";
  let imageCalls = 0;
  let reported = true;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    if (String(input).includes("twitch-tournament")) return Response.json({ state: reported ? "reported" : "unknown", channels: [{ channel: "esl_dota2" }], expiresAt: new Date(Date.now() + 60_000).toISOString() });
    imageCalls++;
    await Promise.resolve();
    return new Response(new Uint8Array([0xff, 0xd8, 0xff, 0x00]), { headers: { "content-type": "image/jpeg" } });
  }) as typeof fetch;
  const url = "http://test/api/local-twitch-preview?channel=esl_dota2";
  const responses = await Promise.all([GET(new Request(url)), GET(new Request(url))]);
  expect(responses.map(response => response.status)).toEqual([200, 200]);
  expect(imageCalls).toBe(1);
  reported = false;
  expect((await GET(new Request(url))).status).toBe(404);
  expect(imageCalls).toBe(1);
});
