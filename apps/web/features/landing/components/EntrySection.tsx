/* Closing CTA: the upcoming draft coach has a waitlist; existing beta participants can still sign in. */
"use client";

import { ActionPrimary } from "@/design/canonical/primitives";
import { ENTRY } from "../copy";
import { LandingSection } from "./LandingSection";

export const ENTRY_PATH = "/login";
export const WAITLIST_PATH = "/waitlist";

export function EntrySection() {
  function handleEnter() {
    window.location.assign(WAITLIST_PATH);
  }

  return (
    <LandingSection id="entry" kicker={ENTRY.kicker} layout="split" lede={ENTRY.lede} title={ENTRY.title}>
      <div className="ld-waitlist">
        <div className="ld-waitlist-action">
          <ActionPrimary onPress={handleEnter} testId="landing-enter">Join the waitlist</ActionPrimary>
        </div>
        <p className="ld-illustrative">{ENTRY.note}</p>
        <a className="ld-waitlist-link" href={ENTRY_PATH} data-testid="landing-signin">{ENTRY.waitlist}</a>
      </div>
    </LandingSection>
  );
}
