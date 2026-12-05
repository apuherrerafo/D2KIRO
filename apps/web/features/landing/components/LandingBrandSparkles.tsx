/* Closing brand moment: isotype + wordmark in white over the Aceternity sparkles. */
"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { GgWordmark } from "@/components/brand/GgWordmark";
import { GgMarkLarge } from "./GgMarkLarge";

const SparklesCore = dynamic(() => import("@/components/ui/sparkles").then((module) => module.SparklesCore), { ssr: false });

const SPECTRAL_TOKENS = ["--r3-spec-pink", "--r3-spec-cyan", "--r3-spec-lime"];
const LINE = "absolute top-0 [background-image:var(--r3-spec-fill)] [mask-image:linear-gradient(90deg,transparent,black_20%,black_80%,transparent)]";

export function LandingBrandSparkles() {
  /* The particle canvas cannot resolve CSS variables, so the brand colors are read from the mounted block. */
  const [colors, setColors] = useState<string[]>([]);
  const [nearby, setNearby] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = host.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") { queueMicrotask(() => setNearby(true)); return; }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setNearby(true); observer.disconnect(); }
    }, { rootMargin: "300px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  function readColors(node: HTMLDivElement | null) {
    if (!node || colors.length > 0) return;
    const style = getComputedStyle(node);
    const found = SPECTRAL_TOKENS.map((token) => style.getPropertyValue(token).trim()).filter(Boolean);
    if (found.length > 0) setColors(found);
  }
  return (
    <div ref={host} className="h-[40rem] w-full flex flex-col items-center justify-center overflow-hidden">
      <div aria-label="ggcopilot" role="img" className="relative z-20 flex items-center justify-center gap-3 md:gap-6 text-white text-4xl md:text-7xl lg:text-9xl leading-none font-medium [font-family:'GG_Outfit',sans-serif] [&_.gg-brand-mark]:w-[1.3em] [&_.gg-brand-mark]:h-[1em] [&_.gg-brand-mark]:fill-current">
        <GgMarkLarge />
        <GgWordmark />
      </div>
      <div className="w-full max-w-[40rem] h-40 relative mt-4" ref={readColors}>
        {/* Gradients */}
        <div className="absolute inset-x-0 -top-px blur-sm"><div className={`${LINE} inset-x-20 h-[4px] w-3/4`} /></div>
        <div className={`${LINE} inset-x-20 h-[2px] w-3/4`} />
        <div className="absolute inset-x-0 -top-1 blur-lg opacity-60"><div className={`${LINE} inset-x-20 h-[10px] w-3/4`} /></div>

        {/* Core component, faded at the edges by a mask so the page background shows through */}
        <div className="absolute inset-0 [mask-image:radial-gradient(350px_200px_at_top,black_20%,transparent)]">
          {nearby && colors.length > 0 && <SparklesCore background="transparent" minSize={0.6} maxSize={1.6} particleDensity={1200} className="w-full h-full" particleColor={colors} />}
        </div>
      </div>
    </div>
  );
}
