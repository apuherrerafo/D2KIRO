"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { ActionQuiet } from "@/design/canonical/primitives";
import { ESPORTS_LIVE_PATH, EsportsLiveWidget } from "@/features/esports-live";
import type { SnapshotLoader } from "@/features/esports-live/hooks";
import type { LiveSourceKind, SyntheticMode } from "@/features/esports-live/types";
import { LIVE_SECTION, LIVE_SHOWCASE, LIVE_SHOWCASE_LABELS } from "../copy";
import { LandingSection } from "./LandingSection";

type WidgetDisplay = "expanded" | "minimized" | "hidden";

export type LiveLaunchWidgetProps = {
  /** Test seam; production defers the board until the section approaches the viewport. */
  eager?: boolean;
  loader?: SnapshotLoader;
  mode?: SyntheticMode;
  source?: LiveSourceKind;
};

function useDeferredLiveMount(host: RefObject<HTMLDivElement | null>, eager: boolean): boolean {
  // Keep the server and first browser render identical. The former has no
  // IntersectionObserver while the latter normally does; deriving initial
  // state from that difference would produce a hydration mismatch.
  const [mounted, setMounted] = useState(eager);
  useEffect(() => {
    if (eager) return undefined;
    if (typeof IntersectionObserver === "undefined") {
      const fallback = window.setTimeout(() => setMounted(true), 0);
      return () => window.clearTimeout(fallback);
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setMounted(true);
        observer.disconnect();
      }
    }, { rootMargin: "320px" });
    if (host.current) observer.observe(host.current);
    return () => observer.disconnect();
  }, [eager, host]);
  return mounted;
}

function ExpandedLiveData({ loader, mode, shouldMount, source }: { loader?: SnapshotLoader; mode: SyntheticMode; shouldMount: boolean; source: LiveSourceKind }) {
  if (!shouldMount) return <p aria-live="polite" className="ld-live-status" data-live-state="loading" role="status">LIVE loads when this section enters view.</p>;
  return <EsportsLiveWidget copy={LIVE_SHOWCASE} exploreHref={ESPORTS_LIVE_PATH} labels={LIVE_SHOWCASE_LABELS} loader={loader} mode={mode} source={source} />;
}

function WidgetControls({ display, onExpand, onHide, onMinimize }: { display: WidgetDisplay; onExpand: () => void; onHide: () => void; onMinimize: () => void }) {
  if (display === "minimized") {
    return (
      <div className="ld-live-controls">
        <ActionQuiet onPress={onExpand}>Expand LIVE</ActionQuiet>
        <ActionQuiet onPress={onHide}>Hide LIVE</ActionQuiet>
      </div>
    );
  }
  return (
    <div className="ld-live-controls">
      <ActionQuiet onPress={onMinimize}>Minimize LIVE</ActionQuiet>
      <ActionQuiet onPress={onHide}>Hide LIVE</ActionQuiet>
    </div>
  );
}

/** Reuses LIVE's one source and scoreboard. It only owns presentation and in-session visibility. */
export function LiveLaunchWidget({ eager = false, loader, mode = "ok", source = "real" }: LiveLaunchWidgetProps) {
  const [display, setDisplay] = useState<WidgetDisplay>("expanded");
  const host = useRef<HTMLDivElement>(null);
  const shouldMount = useDeferredLiveMount(host, eager);

  function handleExpand() {
    setDisplay("expanded");
  }
  function handleHide() {
    setDisplay("hidden");
  }
  function handleMinimize() {
    setDisplay("minimized");
  }

  if (display === "hidden") {
    return (
      <section className="ld-live-restore" data-section="live" data-testid="live-hidden">
        <ActionQuiet onPress={handleExpand}>Restore LIVE</ActionQuiet>
      </section>
    );
  }

  return (
    <LandingSection id="live" kicker={LIVE_SECTION.kicker} lede={LIVE_SECTION.lede} title={LIVE_SECTION.title}>
      <div className="ld-live-widget" data-display={display} data-testid="live-launch-widget" ref={host}>
        <WidgetControls display={display} onExpand={handleExpand} onHide={handleHide} onMinimize={handleMinimize} />
        <a className="ld-live-scoreboard-link" data-testid="live-scoreboard-link" href={ESPORTS_LIVE_PATH}>Open LIVE scoreboard</a>
        <ExpandedLiveData loader={loader} mode={mode} shouldMount={shouldMount && display === "expanded"} source={source} />
      </div>
    </LandingSection>
  );
}
