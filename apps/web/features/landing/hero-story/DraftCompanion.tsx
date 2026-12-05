"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import MetallicPaint from "@/components/metallic-paint/MetallicPaint";
import mascot from "@/public/brand/copilot-draft-pastel.png";
import type { StoryStep } from "./use-hero-story";

const TARGET: Record<StoryStep, string> = {
  picks: ".hs-row--allies .hs-seat[data-you]",
  reveal: ".hs-row--enemy .hs-seat",
  counterA: ".hs-row--enemy .hs-seat:nth-child(2)",
  counterB: ".hs-row--enemy .hs-seat:nth-child(3)",
  synergy: '.hs-node[data-node="synergy"]',
  pool: ".hs-you",
  decide: '.hs-card[data-rank="1"]',
  lock: ".hs-lock",
  place: ".hs-row--allies .hs-seat[data-you]",
  hold: ".hs-row--allies .hs-seat[data-you]",
};

export function DraftCompanion({ reduced, step }: { reduced: boolean; step: StoryStep }) {
  const host = useRef<HTMLDivElement>(null);
  const eyes = useRef<HTMLSpanElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (image.current?.complete && image.current.naturalWidth > 0) setLoaded(true);
  }, []);
  function handleLoad() { setLoaded(true); }

  useEffect(() => {
    if (reduced) { eyes.current?.style.removeProperty("transform"); return; }
    const follow = () => {
      if (!host.current || !eyes.current) return;
      const target = host.current.closest(".hs")?.querySelector(TARGET[step]);
      if (!target) return;
      const box = host.current.getBoundingClientRect();
      const targetBox = target.getBoundingClientRect();
      const dx = targetBox.left + targetBox.width / 2 - (box.left + box.width / 2);
      const dy = targetBox.top + targetBox.height / 2 - (box.top + box.height * 0.37);
      const distance = Math.hypot(dx, dy);
      const limit = Math.min(16, box.width * 0.08);
      eyes.current.style.transform = `translate(${distance ? dx / distance * limit : 0}px, ${distance ? dy / distance * limit : 0}px)`;
    };
    const frame = requestAnimationFrame(follow);
    window.addEventListener("resize", follow);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", follow); };
  }, [reduced, step]);

  return <div aria-hidden="true" className="hs-companion" ref={host}>
    {(step === "counterA" || step === "counterB" || step === "synergy" || step === "pool") && <span className="hs-thought"><span className="hs-thinking-grid">{Array.from({ length: 9 }, (_, index) => <i key={index} style={{ "--hs-cell": [0, 1, 2, 7, 8, 3, 6, 5, 4][index] } as CSSProperties} />)}</span><span>Thinking</span></span>}
    <div className="hs-companion-figure">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={image} src={mascot.src} alt="" onLoad={handleLoad} />
      {loaded && !reduced && <MetallicPaint imageSrc={mascot.src} text={undefined} dpr={1} style={undefined} className="hs-companion-metal" speed={0.12} scale={1} softness={0.3} dispersion={0.06} distortion={0.01} mouseTilt={0} intro={false} />}
      <span className="hs-companion-eyes" ref={eyes}><i /><i /></span>
    </div>
  </div>;
}
