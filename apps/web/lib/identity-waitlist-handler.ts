import { randomBytes, randomUUID } from "node:crypto";
import { activateEmailToken, registerEmail } from "./identity-service";
import { normalizeEmail } from "./waitlist-handler";
import { createResendMailer } from "./waitlist-mailer";
import { verificationEmail } from "./waitlist-emails";
import { createRateLimiter } from "./rate-limit";
import { clientKeys, createSignupLimits, taggedMailboxKey } from "./waitlist-abuse";

const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const DAY = 24 * 60 * 60 * 1000;
const MAX_BODY_BYTES = 8_000;
const signupLimits = createSignupLimits();
const confirmLimiter = createRateLimiter(20, 10 * 60 * 1000);
function json(body: unknown, status = 200): Response { return Response.json(body, { status, headers: { "cache-control": "no-store" } }); }
async function body(request: Request, origin: string): Promise<Record<string, unknown> | null> {
  if (request.headers.get("origin") !== new URL(origin).origin || !(request.headers.get("content-type") ?? "").startsWith("application/json") || Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES || request.body === null) return null;
  const reader = request.body.getReader(); const chunks: Uint8Array[] = []; let size = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.byteLength; if (size > MAX_BODY_BYTES) { await reader.cancel(); return null; } chunks.push(value); }
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
    return typeof parsed === "object" && parsed !== null ? parsed as Record<string, unknown> : null;
  } catch { return null; }
}
function mailer() { return process.env.IDENTITY_EMAIL_DELIVERY_ENABLED === "true" ? createResendMailer(process.env) : null; }

export async function registerWaitlist(request: Request, origin: string | null): Promise<Response> {
  if (origin === null || mailer() === null) return json({ error: "not_open" }, 503);
  const input = await body(request, origin); if (input === null) return json({ error: "bad_request" }, 400);
  if (typeof input.website === "string" && input.website.length > 0) return json({ status: "check_inbox" }, 202);
  const email = normalizeEmail(input.email); if (email === null) return json({ error: "invalid_email" }, 400);
  const now = Date.now(); const { client, network } = clientKeys(request.headers); const tagged = taggedMailboxKey(email);
  if (!signupLimits.client.allow(client, now) || !signupLimits.network.allow(network, now) || (tagged !== null && !signupLimits.tagged.allow(tagged, now)) || !signupLimits.global.allow("all", now)) return json({ error: "rate_limited" }, 429);
  const token = randomBytes(32).toString("base64url"); const result = await registerEmail({ email, token, memberId: randomUUID(), now, expiresAt: now + DAY });
  if (result === null) return json({ error: "unavailable" }, 503);
  if (result.kind === "pending") await mailer()!.send({ to: email, ...verificationEmail(`${new URL(origin).origin}/waitlist/confirm#token=${token}`) }).catch(() => undefined);
  return json({ status: "check_inbox" }, 202);
}

export async function confirmWaitlist(request: Request, origin: string | null, onActivated: (memberId: string) => Promise<void>): Promise<Response> {
  if (origin === null) return json({ error: "unavailable" }, 503);
  const input = await body(request, origin); const token = input?.token;
  if (typeof token !== "string" || !TOKEN.test(token)) return json({ error: "invalid_link" }, 400);
  if (!confirmLimiter.allow(clientKeys(request.headers).client, Date.now())) return json({ error: "rate_limited" }, 429);
  const result = await activateEmailToken(token, Date.now());
  if (result?.kind === "expired") return json({ error: "expired_link" }, 410);
  if (result?.kind !== "activated" || result.memberId === undefined) return json({ error: "invalid_link" }, 400);
  await onActivated(result.memberId);
  return json({ status: "waitlisted", welcomeEmail: "pending" });
}
