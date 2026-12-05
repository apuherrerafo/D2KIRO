import { afterEach, expect, test } from "bun:test";
import { POST } from "./route";

const previousStage = process.env.RAILWAY_ENVIRONMENT_NAME;
const previousLive = process.env.GGCOPILOT_STAGING_LIVE;
afterEach(() => {
  if (previousStage === undefined) delete process.env.RAILWAY_ENVIRONMENT_NAME; else process.env.RAILWAY_ENVIRONMENT_NAME = previousStage;
  if (previousLive === undefined) delete process.env.GGCOPILOT_STAGING_LIVE; else process.env.GGCOPILOT_STAGING_LIVE = previousLive;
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
