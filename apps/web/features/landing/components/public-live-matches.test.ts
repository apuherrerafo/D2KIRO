import { describe, expect, test } from "bun:test";
import { parseLiveMatches } from "./public-live-matches";

const now = Date.parse("2030-01-01T12:00:00Z");
const series = { seriesId: "500", tournament: "Test League", teams: ["Alpha", "Beta"], score: [1, 0], map: { status: "reported", matchId: "900" }, broadcast: "unverified" };
const sample = { schema: "live-matches/v1", state: "reported", partial: false, observedAt: new Date(now).toISOString(), expiresAt: new Date(now + 90_000).toISOString(), tournaments: ["Test League"], series: [series] };

describe("local widget live matches", () => {
  test("accepts a fresh report", () => {
    expect(parseLiveMatches(sample, now).series).toEqual([{ seriesId: "500", tournament: "Test League", teams: ["Alpha", "Beta"], score: [1, 0], mapReported: true }]);
  });
  test("expired, future and malformed answers are unknown", () => {
    expect(parseLiveMatches(sample, now + 90_000).state).toBe("unknown");
    expect(parseLiveMatches(sample, now - 6_000).state).toBe("unknown");
    expect(parseLiveMatches(null, now).state).toBe("unknown");
    expect(parseLiveMatches({ ...sample, series: [] }, now).state).toBe("unknown");
    expect(parseLiveMatches({ ...sample, series: [{ ...series, teams: ["Alpha"] }] }, now).state).toBe("unknown");
  });
  test("a claimed verified broadcast is rejected", () => {
    expect(parseLiveMatches({ ...sample, series: [{ ...series, broadcast: "verified" }] }, now).state).toBe("unknown");
  });
});
