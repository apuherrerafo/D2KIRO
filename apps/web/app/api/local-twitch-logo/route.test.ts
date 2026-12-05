import { afterEach, expect, test } from "bun:test";
import { GET } from "./route";

const previousEnvironment = process.env.NODE_ENV;
const previousFetch = globalThis.fetch;
const environment = process.env as Record<string, string | undefined>;
afterEach(() => { environment.NODE_ENV = previousEnvironment; globalThis.fetch = previousFetch; });

test("the local logo route is unavailable outside development", async () => {
  environment.NODE_ENV = "production";
  expect((await GET(new Request("http://localhost/api/local-twitch-logo?channel=esl_dota2"))).status).toBe(404);
});

test("rejects unapproved channels and profile image hosts", async () => {
  environment.NODE_ENV = "development";
  let calls = 0;
  globalThis.fetch = (async () => {
    calls++;
    return Response.json({ state: "reported", profiles: [{ channel: "esl_dota2", image: "https://example.com/logo.png" }] });
  }) as unknown as typeof fetch;
  expect((await GET(new Request("http://localhost/api/local-twitch-logo?channel=another"))).status).toBe(404);
  expect(calls).toBe(0);
  expect((await GET(new Request("http://localhost/api/local-twitch-logo?channel=esl_dota2"))).status).toBe(404);
  expect(calls).toBe(1);
});
