import { ImageResponse } from "next/og";

export const alt = "GG Copilot — Draft coach for Dota 2";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Se dibuja fuera del DOM de la app: las variables CSS del design system no existen aquí.
const BACKGROUND = "white";
const FOREGROUND = "black";

const FRAME = {
  width: "100%",
  height: "100%",
  display: "flex",
  flexDirection: "column",
  justifyContent: "center",
  padding: 96,
  background: BACKGROUND,
  color: FOREGROUND,
} as const;

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={FRAME}>
        <div style={{ fontSize: 40 }}>GG Copilot · Draft coach for Dota 2</div>
        <div style={{ fontSize: 88, marginTop: 32 }}>Draft data in.</div>
        <div style={{ fontSize: 88 }}>Your next call out.</div>
      </div>
    ),
    size,
  );
}
