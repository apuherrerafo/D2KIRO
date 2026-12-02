import { randomBytes, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { isBetaAdmin } from "@/lib/beta-access";
import { getCanonicalOrigin } from "@/lib/canonical-origin";
import { createDraftInvitationForEmail, listDraftInvitations, revokeDraftInvitation } from "@/lib/identity-service";
import { getSession, renewSessionIfNeeded } from "@/lib/session";
import { normalizeEmail } from "@/lib/waitlist-handler";
import { createResendMailer } from "@/lib/waitlist-mailer";
import { draftInvitationEmail } from "@/lib/waitlist-emails";

const INVITATION_TTL = 7 * 24 * 60 * 60 * 1000;
const ID = /^[A-Za-z0-9_-]{8,128}$/;

export async function GET() {
  const session = await getSession();
  if (!await renewSessionIfNeeded(session)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!isBetaAdmin(session.accountId)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const result = await listDraftInvitations(Date.now());
  return result === null ? NextResponse.json({ error: "unavailable" }, { status: 503 }) : NextResponse.json(result);
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!await renewSessionIfNeeded(session)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!isBetaAdmin(session.accountId)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const origin = getCanonicalOrigin();
  if (origin === null || request.headers.get("origin") !== new URL(origin).origin) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const body = await request.json().catch(() => null) as { action?: unknown; email?: unknown; invitationId?: unknown } | null;
  if (body?.action === "create") {
    const email = normalizeEmail(body.email); if (email === null) return NextResponse.json({ error: "bad_request" }, { status: 400 });
    const mailer = process.env.IDENTITY_EMAIL_DELIVERY_ENABLED === "true" ? createResendMailer(process.env) : null;
    if (mailer === null) return NextResponse.json({ error: "delivery_disabled" }, { status: 503 });
    const token = randomBytes(32).toString("base64url"); const now = Date.now();
    const invitationId = randomUUID(); const result = await createDraftInvitationForEmail({ email, token, invitationId, now, expiresAt: now + INVITATION_TTL });
    if (result?.kind !== "valid") return NextResponse.json({ error: "not_eligible" }, { status: 409 });
    try { await mailer.send({ to: email, ...draftInvitationEmail(`${new URL(origin).origin}/waitlist/confirm#invite=${token}`), idempotencyKey: `draft-invite/${invitationId}` }); }
    catch { await revokeDraftInvitation(invitationId, Date.now()); return NextResponse.json({ error: "delivery_failed" }, { status: 503 }); }
    return NextResponse.json({ ok: true });
  }
  if (body?.action === "revoke" && typeof body.invitationId === "string" && ID.test(body.invitationId)) {
    const result = await revokeDraftInvitation(body.invitationId, Date.now());
    return (result as { ok?: boolean } | null)?.ok === true ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  return NextResponse.json({ error: "bad_request" }, { status: 400 });
}
