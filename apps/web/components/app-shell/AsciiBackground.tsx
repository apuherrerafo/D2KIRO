"use client";

import { useEffect, useRef, useState } from "react";
import GradientASCII from "./GradientASCII";

// React Bits Gradient ASCII (MIT): https://reactbits.dev/backgrounds/gradient-ascii
export function AsciiBackground({ minAspect = 0, lazy = false }: { minAspect?: number; lazy?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const [colors, setColors] = useState<string[] | null>(null);
  const [lightMode, setLightMode] = useState(true);
  const [visible, setVisible] = useState(!lazy);
  const [pixelRatio, setPixelRatio] = useState(1);

  useEffect(() => {
    if (!host.current) return;
    const tokens = getComputedStyle(host.current);
    setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    setLightMode(host.current.closest('[data-theme="dark"]') === null);
    const palette = ["--r3-spec-pink", "--r3-spec-cyan", "--r3-spec-lime"].map((name) => tokens.getPropertyValue(name).trim());
    if (palette.every(Boolean)) setColors(palette);
  }, []);

  useEffect(() => {
    if (!lazy || !host.current) return;
    if (typeof IntersectionObserver === "undefined") {
      queueMicrotask(() => setVisible(true));
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setVisible(true); observer.disconnect(); }
    }, { rootMargin: "300px" });
    observer.observe(host.current);
    return () => observer.disconnect();
  }, [lazy]);

  return <div ref={host} className="ap-loading-ascii" aria-hidden="true">{visible && colors && <GradientASCII colors={colors} shape="horizon" lightMode={lightMode} intro={false} speed={0.3} flicker={0.06} minAspect={minAspect} dpr={pixelRatio} />}</div>;
}
