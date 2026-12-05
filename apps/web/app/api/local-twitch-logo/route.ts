import { twitchImageCache } from "@/lib/twitch-image-cache";
import { isLivePreviewEnabled } from "@/lib/live-preview";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isLivePreviewEnabled()) return new Response(null, { status: 404 });
  const channel = new URL(request.url).searchParams.get("channel");
  if (!channel || !["esl_dota2", "esl_dota2ember", "esl_dota2storm", "esl_dota2earth"].includes(channel)) return new Response(null, { status: 404 });
  try {
    const response = await fetch("http://127.0.0.1:3223/twitch-profiles", { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(7000) });
    if (!response.ok || !response.body) throw new Error("profiles unavailable");
    const reader = response.body.getReader(); let size = 0, text = ""; const decoder = new TextDecoder();
    for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > 16_384) { await reader.cancel(); throw new Error("too large"); } text += decoder.decode(value, { stream: true }); }
    const data = JSON.parse(text + decoder.decode());
    const matches = Array.isArray(data.profiles) ? data.profiles.filter((p: { channel?: unknown }) => p?.channel === channel) : [];
    if (data.state !== "reported" || matches.length !== 1 || typeof matches[0].image !== "string") throw new Error("profile not found");
    const url = new URL(matches[0].image);
    if (url.protocol !== "https:" || url.host !== "static-cdn.jtvnw.net" || url.username || url.password || url.search || url.hash || !/^\/jtv_user_pictures\/[a-zA-Z0-9_-]+-profile_image-\d+x\d+\.(?:png|jpe?g)$/i.test(url.pathname)) throw new Error("invalid image");
    const cached = await twitchImageCache.get(`logo:${url.href}`, 3_600_000, async () => {
    const image = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(5000) });
    const type = image.headers.get("content-type")?.toLowerCase().split(";")[0];
    if (!image.ok || !image.body || (type !== "image/png" && type !== "image/jpeg")) throw new Error("invalid image");
    const source = image.body.getReader(); const chunks: Uint8Array[] = []; size = 0;
    for (;;) { const { done, value } = await source.read(); if (done) break; size += value.length; if (size > 1_000_000) { await source.cancel(); throw new Error("too large"); } chunks.push(value); }
    const bytes = new Uint8Array(size); let offset = 0; for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    const png = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
    if (size < 4 || (type === "image/jpeg" ? !jpeg : !png)) throw new Error("invalid image");
    return { bytes, type };
    });
    return new Response(cached.bytes, { headers: { "Content-Type": cached.type, "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" } });
  } catch { return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } }); }
}
