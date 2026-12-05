import { describe, expect, test } from "bun:test";
import { parseLiveSignal } from "./public-live-signal";
const at = Date.parse("2026-12-04T12:00:00Z");
const valid = { schema: "live-signal/v1", state: "live_reported", observedAt: new Date(at).toISOString(), expiresAt: new Date(at + 90_000).toISOString() };
describe("public live signal", () => {
  test("only accepts fresh valid reports", () => {
    expect(parseLiveSignal(valid, at + 1).state).toBe("live_reported");
    expect(parseLiveSignal(valid, at + 90_000).state).toBe("unknown");
    expect(parseLiveSignal(valid, at - 1).state).toBe("unknown");
    expect(parseLiveSignal({ ...valid, expiresAt: new Date(at + 90_001).toISOString() }, at + 1).state).toBe("unknown");
    expect(parseLiveSignal({ ...valid, state: "synthetic" }, at + 1).state).toBe("unknown");
    expect(parseLiveSignal({ ...valid, observedAt: "invalid" }, at + 1).state).toBe("unknown");
    expect(parseLiveSignal(null, at + 1).state).toBe("unknown");
  });
});
