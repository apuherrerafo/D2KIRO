"use client";

import { useEffect, useRef, useState } from "react";
import first from "@/public/brand/gallery-player-1.webp";
import second from "@/public/brand/gallery-player-2.webp";
import third from "@/public/brand/gallery-player-3.webp";
import "./companion-gallery.css";

const photos = [first.src, second.src, third.src];
const descriptions = ["A player looking at the ggcopilot companion", "A player smiling beside the ggcopilot companion", "A player listening to the ggcopilot companion"];
const cardWidthFor = (width: number) => Math.min(width < 600 ? width * 0.62 : width * 0.23, 280);
const random = (x: number, y: number, seed: number) => {
  const value = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return value - Math.floor(value);
};

/** A continuously draggable strip whose images break into image-coloured tiles at the edges. */
export function CompanionGallery({ reducedMotion }: { reducedMotion: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const offset = useRef(0);
  const targetOffset = useRef(0);
  const dragging = useRef<number | null>(null);
  const paused = useRef(false);
  const [isPaused, setPaused] = useState(false);
  const [ready, setReady] = useState(false);
  const [activated, setActivated] = useState(false);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    if (typeof IntersectionObserver === "undefined") {
      queueMicrotask(() => setActivated(true));
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setActivated(true); observer.disconnect(); }
    }, { rootMargin: "300px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!activated) return;
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;
    let frame = 0;
    let alive = true;
    let last = 0;
    let lastPaint = 0;
    let visible = typeof IntersectionObserver === "undefined";
    const images = photos.map((src) => { const image = new Image(); image.src = src; return image; });
    Promise.all(images.map((image) => image.decode())).then(() => { if (alive) setReady(true); }).catch(() => {});

    const render = (time: number) => {
      if (lastPaint && time - lastPaint < 32) { frame = requestAnimationFrame(render); return; }
      lastPaint = time;
      const bounds = element.getBoundingClientRect();
      if (bounds.bottom < 0 || bounds.top > window.innerHeight || document.visibilityState !== "visible") { last = 0; frame = 0; return; }
      const width = element.clientWidth;
      const height = element.clientHeight;
      if (!width || !height) { frame = requestAnimationFrame(render); return; }
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (element.width !== Math.round(width * dpr) || element.height !== Math.round(height * dpr)) {
        element.width = Math.round(width * dpr); element.height = Math.round(height * dpr);
      }
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.clearRect(0, 0, width, height);
      const cardWidth = cardWidthFor(width);
      const cardHeight = Math.min(height * 0.89, cardWidth * 1.3);
      const top = (height - cardHeight) / 2;
      const gap = 22;
      const step = cardWidth + gap;
      const total = step * images.length;
      const elapsed = last ? Math.min(time - last, 40) : 0;
      if (!reducedMotion && !paused.current && dragging.current === null) targetOffset.current += elapsed * 0.04;
      if (dragging.current === null) {
        const easing = reducedMotion ? 1 : 1 - Math.exp(-elapsed / 160);
        offset.current += (targetOffset.current - offset.current) * easing;
      }
      last = time;
      const shift = ((offset.current % total) + total) % total;
      const tile = Math.max(8, Math.round(cardWidth / 21));
      for (let repeat = -1; repeat <= 2; repeat++) {
        images.forEach((image, index) => {
          if (!image.complete || !image.naturalWidth) return;
          const x = index * step + repeat * total - shift + (width - cardWidth) / 2;
          if (x > width + 160 || x + cardWidth < -160) return;
          const sourceWidth = image.naturalWidth;
          const sourceHeight = image.naturalHeight;
          const cropHeight = Math.min(sourceHeight, sourceWidth * cardHeight / cardWidth);
          const cropWidth = cropHeight * cardWidth / cardHeight;
          const cropX = (sourceWidth - cropWidth) / 2;
          const cropY = (sourceHeight - cropHeight) * 0.43;
          for (let y = 0; y < cardHeight; y += tile) for (let col = 0; col < cardWidth; col += tile) {
            const tw = Math.min(tile, cardWidth - col), th = Math.min(tile, cardHeight - y);
            const screenX = x + col;
            const edgeWidth = Math.min(width * (width < 600 ? 0.18 : 0.22), 220);
            const edge = reducedMotion ? 0 : Math.max(0, Math.min(1, 1 - Math.min(screenX, width - screenX) / edgeWidth));
            const n = random(col, y, index), n2 = random(y, col, index + 13), n3 = random(col + y, y, index + 31);
            const phase = Math.max(0, Math.min(1, (edge - n * 0.62) / 0.38));
            const scattered = phase * phase * (3 - 2 * phase);
            const direction = screenX < width / 2 ? -1 : 1;
            const size = 1 - scattered * (0.30 + n2 * 0.48);
            const sourceX = cropX + col / cardWidth * cropWidth;
            const sourceY = cropY + y / cardHeight * cropHeight;
            const sourceTileWidth = tw / cardWidth * cropWidth;
            const sourceTileHeight = th / cardHeight * cropHeight;
            if (scattered < 1) {
              context.globalAlpha = 1 - scattered;
              context.drawImage(image, sourceX, sourceY, sourceTileWidth, sourceTileHeight, screenX, top + y, tw + 0.25, th + 0.25);
            }
            if (scattered > 0) {
              // Each square leaves its own place and returns along the same path.
              const fade = 1 - scattered * (0.25 + n3 * 0.65);
              context.globalAlpha = scattered * fade;
              context.drawImage(image, sourceX + sourceTileWidth * 0.5, sourceY + sourceTileHeight * 0.5, 1, 1, screenX + direction * scattered * (15 + n2 * 105), top + y + (n3 - 0.5) * scattered * 150, tw * size, th * size);
            }
          }
        });
      }
      context.globalAlpha = 1;
      frame = requestAnimationFrame(render);
    };
    const syncAnimation = () => {
      if (visible && document.visibilityState === "visible") {
        if (!frame) frame = requestAnimationFrame(render);
      } else {
        cancelAnimationFrame(frame); frame = 0; last = 0; lastPaint = 0;
      }
    };
    const observer = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; syncAnimation(); });
    observer?.observe(element);
    document.addEventListener("visibilitychange", syncAnimation);
    syncAnimation();
    return () => { alive = false; observer?.disconnect(); document.removeEventListener("visibilitychange", syncAnimation); cancelAnimationFrame(frame); };
  }, [reducedMotion, activated]);

  function move(direction: number) { targetOffset.current += direction * (cardWidthFor(canvas.current?.clientWidth ?? 400) + 22); }
  return (
    <section className="companion-gallery ld-wrap" aria-label="ggcopilot companion gallery">
      <div className="companion-gallery__viewport" onKeyDown={(event) => { if (event.key === "ArrowRight" || event.key === "ArrowLeft") { event.preventDefault(); move(event.key === "ArrowRight" ? 1 : -1); } }} tabIndex={0} aria-label="Image gallery. Drag or use the arrow keys to move through the images.">
        {!ready && <div className="companion-gallery__fallback">{photos.map((src, index) => <img key={descriptions[index]} src={src} alt={descriptions[index]} loading="lazy" decoding="async" />)}</div>}
        <canvas ref={canvas} aria-hidden="true" onPointerDown={(event) => { dragging.current = event.clientX; event.currentTarget.setPointerCapture(event.pointerId); }} onPointerMove={(event) => { if (dragging.current !== null) { offset.current += dragging.current - event.clientX; targetOffset.current = offset.current; dragging.current = event.clientX; } }} onPointerUp={() => { dragging.current = null; }} onPointerCancel={() => { dragging.current = null; }} />
      </div>
      <div className="companion-gallery__controls">{!reducedMotion && <button type="button" onClick={() => { paused.current = !paused.current; setPaused(paused.current); }}>{isPaused ? "Play" : "Pause"}</button>}<button type="button" aria-label="Previous images" onClick={() => move(-1)}>←</button><button type="button" aria-label="Next images" onClick={() => move(1)}>→</button></div>
      <ul className="ld-sr">{descriptions.map((description) => <li key={description}>{description}</li>)}</ul>
    </section>
  );
}
