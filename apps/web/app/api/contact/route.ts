import { createRateLimiter } from "@/lib/rate-limit";
import { normalizeEmail } from "@/lib/waitlist-handler";
import { createResendMailer } from "@/lib/waitlist-mailer";
import { isLivePreviewEnabled } from "@/lib/live-preview";
import { isContactOriginAllowed } from "@/lib/contact-access";
import { clientKeys } from "@/lib/waitlist-abuse";

const limiter = createRateLimiter(5, 60 * 60 * 1000);
const globalLimiter = createRateLimiter(90, 60 * 60 * 1000);
const MAX_BYTES = 8192;

function result(error: string, status: number) {
  return Response.json({ error }, { status, headers: { "cache-control": "no-store" } });
}

export async function POST(request: Request) {
  if (!isLivePreviewEnabled()) return result("unavailable", 404);
  const origin = request.headers.get("origin");
  let originUrl: URL;
  try { originUrl = new URL(origin ?? ""); } catch { return result("forbidden", 403); }
  if (!isContactOriginAllowed(originUrl.origin)) return result("forbidden", 403);
  if (!(request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) return result("invalid", 400);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES || !request.body) return result("invalid", 400);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) { await reader.cancel(); return result("invalid", 400); }
    chunks.push(value);
  }
  let payload: Record<string, unknown>;
  try { const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8")); if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return result("invalid", 400); payload = parsed as Record<string, unknown>; } catch { return result("invalid", 400); }
  const name = typeof payload.name === "string" ? payload.name.trim() : "";
  const email = normalizeEmail(payload.email);
  const message = typeof payload.message === "string" ? payload.message.trim() : "";
  if (!name || name.length > 100 || /[\r\n]/.test(name) || !email || !message || message.length > 4000) return result("invalid", 400);
  const recipient = normalizeEmail(process.env.CONTACT_EMAIL_TO);
  const mailer = createResendMailer(process.env);
  if (!recipient) return result("recipient_unavailable", 503);
  if (!mailer) return result("mailer_unavailable", 503);
  if (!limiter.allow(clientKeys(request.headers).client) || !globalLimiter.allow("all")) return result("rate_limited", 429);
  try { await mailer.send({ to: recipient, subject: "ggcopilot contact form", text: `Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}` }); }
  catch (error) { console.error("[contact] delivery failed", error instanceof Error ? error.message : "unknown"); return result("delivery_unavailable", 503); }
  return Response.json({ ok: true }, { headers: { "cache-control": "no-store" } });
}
