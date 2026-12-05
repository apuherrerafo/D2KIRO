import { classifyTwitchStream, type TwitchStatus } from "@/features/landing/components/twitch-status";

export const dynamic = "force-dynamic";
let cached: { state: TwitchStatus; expires: number } | undefined;
let pending: Promise<TwitchStatus> | undefined;

async function boundedJson(response: Response): Promise<unknown> {
  if (!response.ok || !response.body) throw new Error("provider unavailable");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 32768) { await reader.cancel(); throw new Error("response too large"); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return JSON.parse(new TextDecoder().decode(bytes));
}

async function observe(): Promise<TwitchStatus> {
  const id = process.env.TWITCH_CLIENT_ID;
  const secret = process.env.TWITCH_CLIENT_SECRET;
  if (!id || !secret) return "unknown";
  try {
    const auth = await boundedJson(await fetch("https://id.twitch.tv/oauth2/token", {
      method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(5000),
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: id, client_secret: secret, grant_type: "client_credentials" }),
    }));
    if (!auth || typeof auth !== "object" || !("access_token" in auth) || typeof auth.access_token !== "string" || !auth.access_token || auth.access_token.length > 4096) return "unknown";
    const response = await fetch("https://api.twitch.tv/helix/streams?user_login=esl_dota2", {
      redirect: "error", cache: "no-store", signal: AbortSignal.timeout(5000),
      headers: { Authorization: `Bearer ${auth.access_token}`, "Client-Id": id },
    });
    return classifyTwitchStream(await boundedJson(response));
  } catch { return "unknown"; }
}

export async function GET() {
  const now = Date.now();
  if (!cached || cached.expires <= now) {
    pending ??= observe();
    const state = await pending;
    pending = undefined;
    cached = { state, expires: Date.now() + (state === "unknown" ? 10_000 : 30_000) };
  }
  return Response.json({ state: cached.state }, { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}
