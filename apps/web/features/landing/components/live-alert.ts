import { liveSeries } from "@/features/esports-live/selectors";
import type { LiveLoadState } from "@/features/esports-live/types";

/** A demo, stale response, unconfirmed report, or unavailable source is never a live alert. */
export function hasConfirmedLiveMatch(state: LiveLoadState | undefined): boolean {
  return state?.phase === "ready" && state.data.origin === "real" && state.staleSince === null && liveSeries(state.data.series).confirmed.length > 0;
}
