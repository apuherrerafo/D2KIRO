import { describe, expect, test } from "bun:test";
import { SYNTHETIC_SNAPSHOT } from "@/features/esports-live/fixtures";
import type { LiveLoadState, LiveSnapshot, Series } from "@/features/esports-live/types";
import { hasConfirmedLiveMatch } from "./live-alert";

const base = SYNTHETIC_SNAPSHOT.series[0]!;
function ready(origin: LiveSnapshot["origin"], series: Series[], staleSince: string | null = null): LiveLoadState {
  return { phase: "ready", staleSince, data: { ...SYNTHETIC_SNAPSHOT, origin, series } };
}
const confirmed: Series = { ...base, status: "LIVE", verification: "CROSS_CONFIRMED", flags: [] };

describe("live widget alert", () => {
  test("requires a current confirmed match from a real source", () => {
    expect(hasConfirmedLiveMatch(ready("real", [confirmed]))).toBe(true);
    expect(hasConfirmedLiveMatch(ready("synthetic", [confirmed]))).toBe(false);
    expect(hasConfirmedLiveMatch(ready("real", [confirmed], "old"))).toBe(false);
    expect(hasConfirmedLiveMatch(ready("real", [{ ...confirmed, verification: "PROVIDER_REPORTED" }]))).toBe(false);
    expect(hasConfirmedLiveMatch(ready("real", [{ ...confirmed, flags: ["STALE_LIVE"] }]))).toBe(false);
    expect(hasConfirmedLiveMatch(ready("real", [{ ...confirmed, status: "FINISHED" }]))).toBe(false);
    expect(hasConfirmedLiveMatch({ phase: "error", attempts: 1 })).toBe(false);
    expect(hasConfirmedLiveMatch(undefined)).toBe(false);
  });
});
