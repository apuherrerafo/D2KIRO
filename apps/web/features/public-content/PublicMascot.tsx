"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";

const MetallicPaint = dynamic(() => import("@/components/metallic-paint/MetallicPaint"), { ssr: false });

function MascotFrame({ src, className }: { src: string; className?: string }) {
  const [loaded, setLoaded] = useState(false);
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (image.current?.complete && image.current.naturalWidth > 0) setLoaded(true);
  }, []);
  function handleLoad() { setLoaded(true); }

  return <div className={`pc-mascot-frame ${className ?? ""}`}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img ref={image} src={src} alt="" onLoad={handleLoad} />
    {loaded && <MetallicPaint imageSrc={src} text={undefined} dpr={1} style={undefined} className="pc-mascot-metal" speed={0.12} scale={1} softness={0.3} dispersion={0.06} distortion={0.01} mouseTilt={0} intro={false} />}
  </div>;
}

export function PublicMascot({ open, closed }: { open: string; closed?: string }) {
  return <div className="pc-mascot" aria-hidden="true">
    <MascotFrame key={open} src={open} className={closed ? "pc-mascot-open" : undefined} />
    {closed && <MascotFrame key={closed} src={closed} className="pc-mascot-blink" />}
  </div>;
}
