import { afterEach, expect, test } from "bun:test";
import { POST } from "./route";

const previousStage = process.env.RAILWAY_ENVIRONMENT_NAME;
const previousLive = process.env.GGCOPILOT_STAGING_LIVE;
const oldFetch = globalThis.fetch;
const oldResend = process.env.RESEND_API_KEY;
const oldFrom = process.env.WAITLIST_EMAIL_FROM;
const oldTo = process.env.CONTACT_EMAIL_TO;
afterEach(() => {
  if (previousStage === undefined) delete process.env.RAILWAY_ENVIRONMENT_NAME; else process.env.RAILWAY_ENVIRONMENT_NAME = previousStage;
  if (previousLive === undefined) delete process.env.GGCOPILOT_STAGING_LIVE; else process.env.GGCOPILOT_STAGING_LIVE = previousLive;
  globalThis.fetch = oldFetch;
  for (const [key, value] of [["RESEND_API_KEY", oldResend], ["WAITLIST_EMAIL_FROM", oldFrom], ["CONTACT_EMAIL_TO", oldTo]] as const) {
    if (value === undefined) delete process.env[key]; else process.env[key] = value;
  }
});

test("one client cannot consume another client's contact quota", async () => {
  process.env.RAILWAY_ENVIRONMENT_NAME = "staging";
  process.env.GGCOPILOT_STAGING_LIVE = "1";
  process.env.RESEND_API_KEY = "mock";
  process.env.WAITLIST_EMAIL_FROM = "sender@example.test";
  process.env.CONTACT_EMAIL_TO = "recipient@example.test";
  globalThis.fetch = (async () => Response.json({ id: "mock" })) as unknown as typeof fetch;
  const request = (ip: string) => new Request("http://test/api/contact", { method: "POST", headers: { origin: "https://ggcopilot-live-isolated-staging.up.railway.app", "content-type": "application/json", "x-real-ip": ip }, body: JSON.stringify({ name: "Tester", email: "person@example.test", message: "hello" }) });
  for (let i = 0; i < 5; i++) expect((await POST(request("192.0.2.1"))).status).toBe(200);
  expect((await POST(request("192.0.2.1"))).status).toBe(429);
  expect((await POST(request("198.51.100.2"))).status).toBe(200);
});

test("allows only the staging origin and keeps production closed", async () => {
  process.env.RAILWAY_ENVIRONMENT_NAME = "staging";
  process.env.GGCOPILOT_STAGING_LIVE = "1";
  const request = (origin: string) => new Request("http://test/api/contact", { method: "POST", headers: { origin, "content-type": "application/json" }, body: "{}" });
  expect((await POST(request("https://ggcopilot-live-isolated-staging.up.railway.app"))).status).toBe(400);
  expect((await POST(request("https://example.com"))).status).toBe(403);
  process.env.RAILWAY_ENVIRONMENT_NAME = "production";
  expect((await POST(request("https://ggcopilot-live-isolated-staging.up.railway.app"))).status).toBe(404);
});
