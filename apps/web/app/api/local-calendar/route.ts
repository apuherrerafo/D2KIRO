import { isLivePreviewEnabled } from "@/lib/live-preview";
import { parseCalendar, UNAVAILABLE_CALENDAR } from "@/features/landing/components/public-calendar";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isLivePreviewEnabled()) return new Response(null, { status: 404 });
  let result = UNAVAILABLE_CALENDAR;
  try {
    const response = await fetch("http://127.0.0.1:3223/calendar", { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(2500) });
    if (response.ok && response.body) {
      const reader = response.body.getReader();
      const pieces: Uint8Array[] = [];
      let size = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 100_000) { await reader.cancel(); throw new Error("calendar too large"); }
        pieces.push(value);
      }
      const buffer = new Uint8Array(size); let offset = 0;
      for (const piece of pieces) { buffer.set(piece, offset); offset += piece.byteLength; }
      result = parseCalendar(JSON.parse(new TextDecoder().decode(buffer)), Date.now());
    }
  } catch { result = UNAVAILABLE_CALENDAR; }
  return Response.json(result, { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}
