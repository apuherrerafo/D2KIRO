import { twitchImageCache } from "@/lib/twitch-image-cache";
import { isLivePreviewEnabled } from "@/lib/live-preview";
export const dynamic = "force-dynamic";

// Local-only image proxy. The channel roster and destination are fixed; no URL comes from the client.
export async function GET(request: Request) {
  if (!isLivePreviewEnabled()) return new Response(null, { status: 404 });
  const channel = new URL(request.url).searchParams.get("channel");
  const allowed = new Set(["esl_dota2", "esl_dota2ember", "esl_dota2storm", "esl_dota2earth"]);
  if (!channel || !allowed.has(channel)) return new Response(null, { status: 404 });
  try {
    const state = await fetch("http://127.0.0.1:3223/twitch-tournament", { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(2500) });
    if (!state.ok || !state.body) throw new Error("unknown");
    const reader = state.body.getReader(); let size = 0, json = ""; const decoder = new TextDecoder();
    for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > 16_384) { await reader.cancel(); throw new Error("too large"); } json += decoder.decode(value, { stream: true }); }
    const report = JSON.parse(json + decoder.decode());
    if (report.state !== "reported" || !Array.isArray(report.channels) || !report.channels.some((entry: { channel?: unknown }) => entry?.channel === channel) || typeof report.expiresAt !== "string" || !Number.isFinite(Date.parse(report.expiresAt)) || Date.parse(report.expiresAt) <= Date.now()) throw new Error("not live");
    const cached = await twitchImageCache.get(`preview:${channel}`, 60_000, async () => {
    const image = await fetch(`https://static-cdn.jtvnw.net/previews-ttv/live_user_${channel}-640x360.jpg`, { redirect: "error", signal: AbortSignal.timeout(5000) });
    if (!image.ok || !image.body || !image.headers.get("content-type")?.toLowerCase().startsWith("image/jpeg")) throw new Error("invalid image");
    const content = image.body.getReader(); const chunks: Uint8Array[] = []; size = 0;
    for (;;) { const { done, value } = await content.read(); if (done) break; size += value.length; if (size > 1_000_000) { await content.cancel(); throw new Error("image too large"); } chunks.push(value); }
    const bytes = new Uint8Array(size); let offset = 0; for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    if (size < 3 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) throw new Error("invalid image");
    return { bytes, type: "image/jpeg" };
    });
    return new Response(cached.bytes, { headers: { "Content-Type": cached.type, "Cache-Control": "private, max-age=60", "X-Content-Type-Options": "nosniff" } });
  } catch { return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } }); }
}
