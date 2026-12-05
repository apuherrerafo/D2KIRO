import { describe, expect, test } from "bun:test";
import { isLivePreviewEnabled } from "./live-preview";

describe("live preview isolation", () => {
  test("enables local development and explicitly configured Railway staging only", () => {
    expect(isLivePreviewEnabled({ NODE_ENV: "development" })).toBe(true);
    expect(isLivePreviewEnabled({ NODE_ENV: "production" })).toBe(false);
    expect(isLivePreviewEnabled({ NODE_ENV: "production", GGCOPILOT_STAGING_LIVE: "1", RAILWAY_ENVIRONMENT_NAME: "production" })).toBe(false);
    expect(isLivePreviewEnabled({ NODE_ENV: "production", RAILWAY_ENVIRONMENT_NAME: "staging" })).toBe(false);
    expect(isLivePreviewEnabled({ NODE_ENV: "production", GGCOPILOT_STAGING_LIVE: "1", RAILWAY_ENVIRONMENT_NAME: "staging" })).toBe(true);
  });
});
