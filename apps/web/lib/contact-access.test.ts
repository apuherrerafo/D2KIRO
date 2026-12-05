import { expect, test } from "bun:test";
import { isContactOriginAllowed } from "./contact-access";

test("contact accepts only local development or the explicit isolated staging origin", () => {
  expect(isContactOriginAllowed("http://localhost:3216", { NODE_ENV: "development" })).toBe(true);
  expect(isContactOriginAllowed("https://ggcopilot-live-isolated-staging.up.railway.app", { NODE_ENV: "production", RAILWAY_ENVIRONMENT_NAME: "staging", GGCOPILOT_STAGING_LIVE: "1" })).toBe(true);
  expect(isContactOriginAllowed("https://example.com", { NODE_ENV: "production", RAILWAY_ENVIRONMENT_NAME: "staging", GGCOPILOT_STAGING_LIVE: "1" })).toBe(false);
  expect(isContactOriginAllowed("https://ggcopilot-live-isolated-staging.up.railway.app", { NODE_ENV: "production", RAILWAY_ENVIRONMENT_NAME: "production", GGCOPILOT_STAGING_LIVE: "1" })).toBe(false);
});
