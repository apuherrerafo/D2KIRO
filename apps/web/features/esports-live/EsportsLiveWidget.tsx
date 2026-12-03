"use client";

import { ActionQuiet } from "@/design/canonical/primitives";
import { LiveShowcase, type LiveShowcaseProps } from "./LiveShowcase";
import { useLiveSnapshot, type SnapshotLoader } from "./hooks";
import { LiveLabelsProvider } from "./labels-context";
import { showcaseStateOf } from "./showcase-model";
import type { LiveLabels, LiveSourceKind, SyntheticMode } from "./types";

/** Stable embedding contract: hosts provide copy and labels; LIVE owns the authenticated projection and state mapping. */
export interface EsportsLiveWidgetProps extends Pick<LiveShowcaseProps, "copy" | "exploreHref"> {
  labels: LiveLabels;
  /** Test seams. Production defaults always use the real collector projection. */
  loader?: SnapshotLoader;
  mode?: SyntheticMode;
  source?: LiveSourceKind;
}

function LiveWidgetStatus({ phase, retry }: { phase: ReturnType<typeof useLiveSnapshot>["state"]; retry: () => void }) {
  if (phase.phase === "loading") return <p aria-live="polite" className="ld-live-status" data-live-state="loading" role="status">Loading LIVE scoreboard…</p>;
  if (phase.phase === "unavailable") return <p className="ld-live-status" data-live-state="empty">No LIVE coverage is available right now.</p>;
  if (phase.phase === "error") {
    return (
      <div className="ld-live-status" data-live-state="error" role="alert">
        <p>LIVE could not refresh. The dedicated scoreboard may still have the latest update.</p>
        <ActionQuiet onPress={retry}>Retry LIVE</ActionQuiet>
      </div>
    );
  }
  return null;
}

export function EsportsLiveWidget({ copy, exploreHref, labels, loader, mode = "ok", source = "real" }: EsportsLiveWidgetProps) {
  const { retry, state } = useLiveSnapshot(source, mode, loader);
  if (state.phase !== "ready") return <LiveWidgetStatus phase={state} retry={retry} />;
  return (
    <LiveLabelsProvider labels={labels}>
      <LiveShowcase copy={copy} exploreHref={exploreHref} state={showcaseStateOf({ phase: "ready", data: state.data })} />
    </LiveLabelsProvider>
  );
}
