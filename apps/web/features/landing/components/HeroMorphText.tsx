"use client";

import { useEffect, useId, useRef } from "react";

// Adapted from Magic UI Morphing Text: https://magicui.design/docs/components/morphing-text
const TEXTS = ["Your next call out.", "Your draft, clearer."];

export function HeroMorphText() {
  const first = useRef<HTMLSpanElement>(null);
  const second = useRef<HTMLSpanElement>(null);
  const filterId = useId().replace(/:/g, "");

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let started = performance.now();
    const draw = (now: number) => {
      if (!first.current || !second.current) return;
      const elapsed = (now - started) / 1000;
      const index = Math.floor(elapsed / 6);
      const fraction = Math.min(1, Math.max(0, (elapsed % 6 - 4.5) / 1.5));
      const apply = (element: HTMLSpanElement, amount: number) => {
        element.style.filter = `blur(${Math.min(8 / Math.max(amount, 0.001) - 8, 100)}px)`;
        element.style.opacity = String(Math.pow(amount, 0.4));
      };
      first.current.textContent = TEXTS[index % TEXTS.length];
      second.current.textContent = TEXTS[(index + 1) % TEXTS.length];
      apply(first.current, 1 - fraction);
      apply(second.current, fraction);
      frame = requestAnimationFrame(draw);
    };
    const update = () => {
      cancelAnimationFrame(frame);
      if (media.matches || document.documentElement.dataset.motion === "reduced") {
        if (first.current && second.current) {
          first.current.textContent = TEXTS[0];
          first.current.style.filter = "none";
          first.current.style.opacity = "1";
          second.current.style.opacity = "0";
        }
      } else {
        started = performance.now();
        frame = requestAnimationFrame(draw);
      }
    };
    update();
    media.addEventListener("change", update);
    return () => { cancelAnimationFrame(frame); media.removeEventListener("change", update); };
  }, []);

  return <span className="ld-morph" aria-hidden="true">
    <span className="ld-morph-reserve">Your next call out.</span>
    <span className="ld-morph-layers" style={{ filter: `url(#${filterId}) blur(0.6px)` }}>
      <span ref={first} className="ld-morph-text">Your next call out.</span>
      <span ref={second} className="ld-morph-text ld-morph-next" />
    </span>
    <svg className="ld-morph-filter" aria-hidden="true"><defs><filter id={filterId}><feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 255 -140" /></filter></defs></svg>
  </span>;
}
