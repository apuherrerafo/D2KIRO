import { isLivePreviewEnabled } from "@/lib/live-preview";
import { parseCalendar, safeCalendarLogo } from "@/features/landing/components/public-calendar";
import { createLogoCache } from "./logo-cache";
import { createPersistentLogoLoader } from "./persistent-logo-store";
import { tmpdir } from "node:os";
import { join } from "node:path";

const logoCache = createLogoCache(createPersistentLogoLoader(join(tmpdir(), "ggcopilot-team-logos"), async (url) => {
  const image = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(5000) });
  const type = image.headers.get("content-type")?.split(";")[0];
  if (!image.ok || !image.body || !type || !["image/png", "image/jpeg", "image/webp"].includes(type)) throw new Error("invalid image");
  const reader = image.body.getReader(), chunks: Uint8Array[] = []; let size = 0;
  while (true) {
    const { done, value } = await reader.read(); if (done) break;
    size += value.byteLength; if (size > 1_000_000) { await reader.cancel(); throw new Error("image too large"); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return { bytes, type };
}));

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  if (!isLivePreviewEnabled()) return new Response(null, { status: 404 });
  const query = new URL(request.url).searchParams;
  const match = query.get("match"), team = query.get("team");
  if (!match || !/^[1-9]\d{0,14}$/.test(match) || (team !== "0" && team !== "1")) return new Response(null, { status: 400 });
  try {
    const response = await fetch("http://127.0.0.1:3223/calendar", { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(2500) });
    if (!response.ok) throw new Error("calendar unavailable");
    const text = await response.text();
    if (text.length > 100_000) throw new Error("calendar too large");
    const raw: unknown = JSON.parse(text);
    const safe = parseCalendar(raw, Date.now());
    if (safe.status !== "available" || !safe.matches.some(item => item.id === Number(match))) throw new Error("match unavailable");
    if (!raw || typeof raw !== "object") throw new Error("invalid calendar");
    const matches = (raw as { matches?: unknown }).matches;
    if (!Array.isArray(matches)) throw new Error("invalid matches");
    const item = matches.find(value => value && typeof value === "object" && value.id === Number(match));
    const logo = safeCalendarLogo(Array.isArray(item?.logos) ? item.logos[Number(team)] : null);
    if (!logo) throw new Error("logo unavailable");
    const { bytes, type } = await logoCache.get(logo);
    return new Response(bytes, { headers: { "Content-Type": type, "Cache-Control": "private, max-age=300", "X-Content-Type-Options": "nosniff" } });
  } catch { return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } }); }
}
