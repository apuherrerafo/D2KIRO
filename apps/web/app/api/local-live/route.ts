import { isLivePreviewEnabled } from "@/lib/live-preview";
export const dynamic = "force-dynamic";

const UNKNOWN = { schema: "live-matches/v1", state: "unknown" };

/** Development only: relays the local radar. The browser validates shape and age. */
export async function GET() {
  if (!isLivePreviewEnabled()) return new Response(null, { status: 404 });
  let result: unknown = UNKNOWN;
  try {
    const response = await fetch("http://127.0.0.1:3223/live", { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(2500) });
    if (response.ok && response.body) {
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let text = "";
      let size = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 32_768) { await reader.cancel(); throw new Error("live too large"); }
        text += decoder.decode(value, { stream: true });
      }
      result = JSON.parse(text + decoder.decode());
    }
  } catch { result = UNKNOWN; }
  return Response.json(result, { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}
