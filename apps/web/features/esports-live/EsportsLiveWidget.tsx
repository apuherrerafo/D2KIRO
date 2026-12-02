"use client";

import { LiveShowcase, type LiveShowcaseProps } from "./LiveShowcase";
import { useLiveSnapshot, type SnapshotLoader } from "./hooks";
import { LiveLabelsProvider } from "./labels-context";
import { showcaseStateOf, type ShowcaseInput } from "./showcase-model";
import type { LiveLabels, LiveSourceKind, SyntheticMode } from "./types";

/** Stable embedding contract: hosts provide copy and labels; LIVE owns the authenticated projection and state mapping. */
export interface EsportsLiveWidgetProps extends Pick<LiveShowcaseProps, "copy" | "exploreHref"> {
  labels: LiveLabels;
  /** Test seams. Production defaults always use the real collector projection. */
  loader?: SnapshotLoader;
  mode?: SyntheticMode;
  source?: LiveSourceKind;
}

function showcaseInput(state: ReturnType<typeof useLiveSnapshot>["state"]): ShowcaseInput {
  if (state.phase === "loading") return { phase: "loading" };
  if (state.phase === "ready") return { phase: "ready", data: state.data };
  return { phase: "error" };
}

export function EsportsLiveWidget({ copy, exploreHref, labels, loader, mode = "ok", source = "real" }: EsportsLiveWidgetProps) {
  const { state } = useLiveSnapshot(source, mode, loader);
  return (
    <LiveLabelsProvider labels={labels}>
      <LiveShowcase copy={copy} exploreHref={exploreHref} state={showcaseStateOf(showcaseInput(state))} />
    </LiveLabelsProvider>
  );
}
