import { isLivePreviewEnabled } from "@/lib/live-preview";
import { open } from "node:fs/promises";
import { resolve } from "node:path";
import { projectReportedBroadcast, projectReviewedBroadcasts, UNKNOWN_BROADCAST, type BroadcastChoices } from "@/features/landing/components/verified-broadcast";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isLivePreviewEnabled()) return new Response(null, { status: 404 });
  let result: BroadcastChoices = UNKNOWN_BROADCAST;
  try {
    const file = await open(resolve(process.cwd(), "../../tmp/live-broadcast-review.json"), "r");
    let raw: string;
    try {
      const bytes = Buffer.alloc(2049);
      const { bytesRead } = await file.read(bytes, 0, bytes.length, 0);
      if (bytesRead > 2048) throw new Error("review too large");
      raw = bytes.subarray(0, bytesRead).toString("utf8");
    } finally { await file.close(); }
    let feed: unknown = null;
    try {
      const response = await fetch("http://127.0.0.1:3223/live", { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(2500) });
      if (!response.ok || !response.body) throw new Error("live unavailable");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let text = "", size = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 32_768) { await reader.cancel(); throw new Error("live too large"); }
        text += decoder.decode(value, { stream: true });
      }
      feed = JSON.parse(text + decoder.decode());
    } catch { /* A reviewed tournament channel does not require a currently active map. */ }
    result = projectReviewedBroadcasts(JSON.parse(raw), feed, Date.now());
  } catch { result = UNKNOWN_BROADCAST; }
  if (result.state === "unknown") {
    try {
      const response = await fetch("http://127.0.0.1:3223/twitch-tournament", { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(2500) });
      const contentLength = Number(response.headers.get("content-length"));
      if (!response.ok || !response.body || (contentLength && contentLength > 16_384)) throw new Error("twitch unavailable");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let text = "", size = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 16_384) { await reader.cancel(); throw new Error("twitch too large"); }
        text += decoder.decode(value, { stream: true });
      }
      result = projectReportedBroadcast(JSON.parse(text + decoder.decode()), Date.now());
    } catch { /* Unknown means no reliable tournament report. */ }
  }
  return Response.json(result, { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}
