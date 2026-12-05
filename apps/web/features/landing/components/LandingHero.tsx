/* LANDING-01C · hero. The product is the hero's visual and it tells its own story, unprompted (~13 s,
   then the next draft, in place): our supports are locked while the enemy's stay hidden, the enemy reveal is the new
   information, counter / synergy / the player's own context move the Mid scores for named reasons, one call resolves
   as #1 and is locked into Pos 2. See `hero-story/HeroStory.tsx`.
   The copy, the actions and the Coach slot are readable and usable from frame 0. Reduced motion plays the
   same five moments once, as crossfades. */
"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { AsciiBackground } from "@/components/app-shell/AsciiBackground";
import { CoachCueScope, CoachSlot, type CoachCue } from "../coach/coach-slot";
import { HERO } from "../copy";
import { HeroStory } from "../hero-story/HeroStory";
import type { StoryStep } from "../hero-story/use-hero-story";
import { LandingWaitlist } from "./LandingWaitlist";
import { HeroMorphText } from "./HeroMorphText";
import copilotHero from "@/public/brand/copilot-hero-clean.png";
import MetallicPaint from "@/components/metallic-paint/MetallicPaint";
import { SOCIAL_ICONS } from "./social-icons";

/** What the Coach is doing at each step of the story — bound to the product moment, never to what it says. */
const COACH_BY_STEP: Readonly<Record<StoryStep, CoachCue>> = {
  picks: { anchor: "rival", state: "watching" },
  reveal: { anchor: "rival", state: "analyzing" },
  counterA: { anchor: "evidence", state: "analyzing" },
  counterB: { anchor: "evidence", state: "analyzing" },
  synergy: { anchor: "evidence", state: "analyzing" },
  pool: { anchor: "pool", state: "analyzing" },
  decide: { anchor: "turn", state: "pointing" },
  lock: { anchor: "turn", state: "confirming" },
  place: { anchor: "turn", state: "confirming" },
  hold: { anchor: "turn", state: "confirming" },
};

function HeroCopy({ siteKey }: { siteKey: string | null }) {
  return (
    <div className="ld-hero-copy">
      <p className="ld-kicker">{HERO.eyebrow}</p>
      <h1 className="ld-h1" id="hero-title">
        <span className="ld-sr">{HERO.headlineLead} </span>
        <span className="ld-h1-lead" aria-hidden="true">
          {HERO.headlineLead.split(" ").map((word, wordIndex, words) => (
            <span className="ld-soft-word" aria-hidden="true" key={`${word}-${wordIndex}`}>
              {Array.from(word).map((letter, letterIndex) => <span className="ld-soft-letter" key={letterIndex} style={{ "--ld-letter": words.slice(0, wordIndex).join("").length + letterIndex } as CSSProperties}>{letter}</span>)}
              {wordIndex < words.length - 1 && "\u00a0"}
            </span>
          ))}
        </span>
        <span className="ld-sr">{HERO.headlineAccent}</span>
        <span className="ld-h1-accent"><HeroMorphText /></span>
      </h1>
      <p className="ld-hero-sub">{HERO.sub}</p>
      <div className="ld-hero-actions">
        <LandingWaitlist siteKey={siteKey} />
      </div>
      {process.env.NODE_ENV === "development" ? <div className="ld-social-preview" aria-hidden="true">{Object.entries(SOCIAL_ICONS).map(([network, path]) => <span className="ld-social-glass" key={network}><svg viewBox={network === "linkedin" ? "0 0 16 16" : "0 0 24 24"} aria-hidden="true"><path d={path} /></svg></span>)}</div> : <p className="ld-reassurance">{HERO.reassurance}</p>}
    </div>
  );
}

/** `departing`: the Memory handoff has begun, so the story settles on the canonical Puck lock instead of looping on. */
export function LandingHero({ departing = false, siteKey = null }: { departing?: boolean; siteKey?: string | null }) {
  const [step, setStep] = useState<StoryStep>("picks");
  const [mascotLoaded, setMascotLoaded] = useState(false);
  const mascotImage = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (mascotImage.current?.complete) setMascotLoaded(true);
  }, []);

  return (
    <section aria-labelledby="hero-title" className="ld-hero" data-section="hero" data-story-step={step} id="hero">
      <AsciiBackground minAspect={1.15} />
      <svg className="ld-hero-waves" viewBox="0 0 1600 800" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="ld-wave-spectrum" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="var(--r3-spec-lime)" /><stop offset="48%" stopColor="var(--r3-spec-cyan)" /><stop offset="100%" stopColor="var(--r3-spec-pink)" /></linearGradient>
          <linearGradient id="ld-wave-upper-light" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="var(--r3-spec-lime)" /><stop offset="30%" stopColor="var(--r3-spec-lime)" stopOpacity=".15" /><stop offset="75%" stopColor="var(--r3-spec-cyan)" stopOpacity=".8" /><stop offset="100%" stopColor="var(--r3-spec-cyan)" stopOpacity="0" /></linearGradient>
          <linearGradient id="ld-wave-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--r3-spec-cyan)" stopOpacity=".18" /><stop offset="55%" stopColor="var(--r3-spec-pink)" stopOpacity=".06" /><stop offset="100%" stopColor="var(--r3-bg)" stopOpacity="0" /></linearGradient>
          <linearGradient id="ld-wave-upper" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="var(--r3-spec-lime)" stopOpacity=".65" /><stop offset="42%" stopColor="var(--r3-spec-cyan)" stopOpacity=".18" /><stop offset="100%" stopColor="var(--r3-bg)" stopOpacity="0" /></linearGradient>
          <linearGradient id="ld-wave-lower-light" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="var(--r3-spec-cyan)" /><stop offset="48%" stopColor="var(--r3-spec-cyan)" /><stop offset="72%" stopColor="var(--r3-spec-pink)" /><stop offset="88%" stopColor="var(--r3-spec-pink)" /><stop offset="100%" stopColor="var(--r3-spec-cyan)" /></linearGradient>
        </defs>
        <path className="ld-wave-upper-fill" d="M-80 220 C60 220 100 85 300 90 C460 95 510 120 650 55 C770 -5 870 -45 1030 -65 L1680 -80 L-80 -80 Z" />
        <path className="ld-wave-glow ld-wave-glow-upper" d="M-80 220 C60 220 100 85 300 90 C460 95 510 120 650 55 C770 -5 870 -45 1030 -65" />
        <path className="ld-wave-line ld-wave-line-secondary" d="M-80 220 C60 220 100 85 300 90 C460 95 510 120 650 55 C770 -5 870 -45 1030 -65" />
        <path className="ld-wave-fill" d="M-80 590 C130 735 290 740 520 610 S720 440 880 490 S1120 620 1290 575 S1480 365 1680 370 L1680 800 L-80 800 Z" />
        <path className="ld-wave-glow ld-wave-glow-lower" d="M-80 590 C130 735 290 740 520 610 S720 440 880 490 S1120 620 1290 575 S1480 365 1680 370" />
        <path className="ld-wave-line ld-wave-line-lower" d="M-80 590 C130 735 290 740 520 610 S720 440 880 490 S1120 620 1290 575 S1480 365 1680 370" />
      </svg>
      <div className="ld-wrap ld-hero-grid">
        <HeroCopy siteKey={siteKey} />
        <div className="ld-hero-mascot" aria-hidden="true" data-loaded={mascotLoaded}>
          <div className="ld-mascot-orbits">
            <span className="ld-mascot-orbit"><i /></span>
            <span className="ld-mascot-orbit"><i /></span>
            <span className="ld-mascot-orbit"><i /></span>
            <span className="ld-mascot-orbit"><i /></span>
            <span className="ld-mascot-orbit"><i /></span>
            <span className="ld-mascot-orbit"><i /></span>
            <span className="ld-mascot-orbit"><i /></span>
            <span className="ld-mascot-orbit"><i /></span>
            <span className="ld-mascot-orbit"><i /></span>
            <span className="ld-mascot-orbit"><i /></span>
          </div>
          <div className="ld-mascot-skeleton" />
          <div className="ld-mascot-figure">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img ref={mascotImage} src={copilotHero.src} alt="" width={1536} height={1024} onLoad={() => setMascotLoaded(true)} onError={() => setMascotLoaded(true)} />
            {mascotLoaded && <MetallicPaint imageSrc={copilotHero.src} text={undefined} dpr={1} style={undefined} className="ld-mascot-metal" speed={0.12} scale={1} softness={0.3} dispersion={0.06} distortion={0.01} mouseTilt={0} intro={false} />}
          </div>
        </div>
        <div className="ld-hero-product">
          <HeroStory onStep={setStep} settle={departing} />
          <p className="ld-sr">{HERO.illustrative}</p>
          <CoachCueScope cue={COACH_BY_STEP[step]}>
            <CoachSlot placement="hero" />
          </CoachCueScope>
        </div>
      </div>
    </section>
  );
}
