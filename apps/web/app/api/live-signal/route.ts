import { UNKNOWN_SIGNAL, parseLiveSignal } from "@/features/landing/components/public-live-signal";
import { isLivePreviewEnabled } from "@/lib/live-preview";

export const dynamic = "force-dynamic";

function endpoint(): URL | null {
  const configured = process.env.LIVE_SIGNAL_ORIGIN;
  const value = configured || (isLivePreviewEnabled() ? "http://127.0.0.1:3219" : "");
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
    if (url.protocol !== "https:" && !(isLivePreviewEnabled() && url.protocol === "http:" && url.hostname === "127.0.0.1" && url.port === "3219")) return null;
    return new URL("/live-signal", url);
  } catch { return null; }
}

export async function GET() {
  let result = UNKNOWN_SIGNAL;
  const url = endpoint();
  if (url) {
    try {
      const response = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(2500) });
      if (response.ok && response.body) {
        const reader = response.body.getReader();
        const pieces: Uint8Array[] = [];
        let size = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > 2048) { await reader.cancel(); throw new Error("invalid signal"); }
          pieces.push(value);
        }
        const buffer = new Uint8Array(size); let offset = 0;
        for (const piece of pieces) { buffer.set(piece, offset); offset += piece.byteLength; }
        result = parseLiveSignal(JSON.parse(new TextDecoder().decode(buffer)), Date.now());
      }
    } catch { result = UNKNOWN_SIGNAL; }
  }
  return Response.json(result, { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}
