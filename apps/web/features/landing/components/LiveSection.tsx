/* LANDING · D2KIRO LIVE, the companion product. One section after the Coach proposition and before the close, so
   the Coach keeps the Hero, the story and the one ActionPrimary. The stage reuses the LIVE feature's own pieces
   (LiveShowcase) on the synthetic fixture — always labelled — and the door is a quiet link to /esports-live, which
   the server keeps behind Steam sign-in and the beta (proxy.ts). The landing itself fetches nothing. */
"use client";

import { ESPORTS_LIVE_PATH, LiveLabelsProvider, LiveShowcase, showcaseStateOf, SYNTHETIC_SNAPSHOT } from "@/features/esports-live";
import { LIVE_SECTION, LIVE_SHOWCASE, LIVE_SHOWCASE_LABELS } from "../copy";
import { LandingSection } from "./LandingSection";

const SHOWCASE_STATE = showcaseStateOf({ phase: "ready", data: SYNTHETIC_SNAPSHOT });

export const LIVE_PATH = ESPORTS_LIVE_PATH;

export function LiveSection() {
  return (
    <LandingSection id="live" kicker={LIVE_SECTION.kicker} lede={LIVE_SECTION.lede} title={LIVE_SECTION.title}>
      <LiveLabelsProvider labels={LIVE_SHOWCASE_LABELS}>
        <LiveShowcase copy={LIVE_SHOWCASE} exploreHref={LIVE_PATH} state={SHOWCASE_STATE} />
      </LiveLabelsProvider>
    </LandingSection>
  );
}
