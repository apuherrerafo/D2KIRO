import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "ggcopilot — Dota 2 draft coach";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage() {
  const image = await readFile(join(process.cwd(), "public/brand/copilot-hero-clean.png"));
  const mascot = `data:image/png;base64,${image.toString("base64")}`;
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "linear-gradient(125deg, #2c421d 0%, #0f1414 48%, #142b2a 100%)", color: "#f4f0e9", overflow: "hidden" }}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", padding: "70px 0 70px 76px", width: 690, position: "relative" }}>
        <div style={{ display: "flex", fontSize: 32, fontWeight: 700, letterSpacing: -1 }}>ggcopilot</div>
        <div style={{ display: "flex", fontSize: 23, fontWeight: 600, color: "#bde86b", marginTop: 68 }}>Draft coach for Dota 2</div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 69, fontWeight: 700, letterSpacing: -3, lineHeight: 1.08, marginTop: 18 }}><span>Draft data in.</span><span>Your next call out.</span></div>
        <div style={{ display: "flex", fontSize: 24, lineHeight: 1.4, color: "#d8d8cf", marginTop: 25, maxWidth: 570 }}>A Dota 2 draft coach in development.</div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={mascot} alt="" width={435} height={435} style={{ position: "absolute", right: 30, top: 95, objectFit: "contain" }} />
    </div>,
    size,
  );
}
