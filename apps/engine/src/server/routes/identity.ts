import { timingSafeEqual } from "node:crypto";
import type { BunSQLiteDatabase } from "drizzle-orm/bun-sqlite";
import { activateEmail, createDraftInvitation, createDraftInvitationForEmail, createOrRefreshRegistration, deleteIdentityBySteam, deleteIdentityMember, getDraftAccess, linkSteamAccount, listDraftInvitations, redeemDraftInvitation, revokeDraftInvitation, unsubscribeIdentityBySteam, unsubscribeIdentityMember } from "../../db/identity-store";

type Db<TSchema extends Record<string, unknown>> = BunSQLiteDatabase<TSchema>;
const HASH = /^[a-f0-9]{64}$/;
const ID = /^[A-Za-z0-9_-]{8,128}$/;

function json(body: unknown, status = 200): Response { return Response.json(body, { status, headers: { "cache-control": "no-store" } }); }
function isInteger(value: unknown): value is number { return typeof value === "number" && Number.isSafeInteger(value); }
function bodyField(body: unknown, name: string): unknown { return typeof body === "object" && body !== null ? (body as Record<string, unknown>)[name] : undefined; }

function trusted(request: Request, secret: string | undefined): boolean {
  const presented = request.headers.get("x-identity-internal-auth");
  if (!secret || secret.length < 32 || !presented || presented.length !== secret.length) return false;
  return timingSafeEqual(Buffer.from(presented), Buffer.from(secret));
}

/** Internal-only DB API. It is reachable only on engine loopback and authenticates the web server again. */
export function createIdentityRoutes<TSchema extends Record<string, unknown>>(db: Db<TSchema>, secret: string | undefined) {
  async function post(request: Request, path: string): Promise<Response> {
    if (!trusted(request, secret)) return json({ error: "unauthorized" }, 401);
    const body = await request.json().catch(() => null);
    if (path === "/api/identity/register") {
      const email = bodyField(body, "email"); const tokenHash = bodyField(body, "tokenHash"); const now = bodyField(body, "now"); const expiresAt = bodyField(body, "expiresAt"); const memberId = bodyField(body, "memberId");
      if (typeof email !== "string" || email.length > 254 || typeof tokenHash !== "string" || !HASH.test(tokenHash) || !isInteger(now) || !isInteger(expiresAt) || expiresAt <= now || typeof memberId !== "string" || !ID.test(memberId)) return json({ error: "bad_request" }, 400);
      return json(createOrRefreshRegistration(db, { email, tokenHash, now, expiresAt, memberId }));
    }
    if (path === "/api/identity/activate" || path === "/api/identity/redeem") {
      const tokenHash = bodyField(body, "tokenHash"); const now = bodyField(body, "now");
      if (typeof tokenHash !== "string" || !HASH.test(tokenHash) || !isInteger(now)) return json({ error: "bad_request" }, 400);
      return json(path.endsWith("activate") ? activateEmail(db, tokenHash, now) : redeemDraftInvitation(db, tokenHash, now));
    }
    if (path === "/api/identity/link-steam" || path === "/api/identity/draft-access") {
      const accountId = bodyField(body, "accountId");
      if (!isInteger(accountId) || accountId < 1 || accountId > 4_294_967_295) return json({ error: "bad_request" }, 400);
      if (path.endsWith("draft-access")) return json(getDraftAccess(db, accountId, Date.now()));
      const memberId = bodyField(body, "memberId"); const now = bodyField(body, "now");
      if (typeof memberId !== "string" || !ID.test(memberId) || !isInteger(now)) return json({ error: "bad_request" }, 400);
      return json(linkSteamAccount(db, memberId, accountId, now));
    }
    if (path === "/api/identity/unsubscribe" || path === "/api/identity/delete") {
      const memberId = bodyField(body, "memberId"); const now = bodyField(body, "now");
      if (typeof memberId !== "string" || !ID.test(memberId) || (path.endsWith("unsubscribe") && !isInteger(now))) return json({ error: "bad_request" }, 400);
      const found = path.endsWith("unsubscribe") ? unsubscribeIdentityMember(db, memberId, now as number) : deleteIdentityMember(db, memberId);
      return found ? json({ ok: true }) : json({ error: "not_found" }, 404);
    }
    if (path === "/api/identity/unsubscribe-account" || path === "/api/identity/delete-account") {
      const accountId = bodyField(body, "accountId"); const now = bodyField(body, "now");
      if (!isInteger(accountId) || accountId < 1 || accountId > 4_294_967_295 || (path.endsWith("unsubscribe-account") && !isInteger(now))) return json({ error: "bad_request" }, 400);
      const found = path.endsWith("unsubscribe-account") ? unsubscribeIdentityBySteam(db, accountId, now as number) : deleteIdentityBySteam(db, accountId);
      return found ? json({ ok: true }) : json({ error: "not_found" }, 404);
    }
    if (path === "/api/identity/invite") {
      const invitationId = bodyField(body, "invitationId"); const memberId = bodyField(body, "memberId"); const tokenHash = bodyField(body, "tokenHash"); const now = bodyField(body, "now"); const expiresAt = bodyField(body, "expiresAt");
      if (typeof invitationId !== "string" || !ID.test(invitationId) || typeof memberId !== "string" || !ID.test(memberId) || typeof tokenHash !== "string" || !HASH.test(tokenHash) || !isInteger(now) || !isInteger(expiresAt) || expiresAt <= now) return json({ error: "bad_request" }, 400);
      return json(createDraftInvitation(db, { invitationId, memberId, tokenHash, now, expiresAt }));
    }
    if (path === "/api/identity/invite-by-email") {
      const invitationId = bodyField(body, "invitationId"); const email = bodyField(body, "email"); const tokenHash = bodyField(body, "tokenHash"); const now = bodyField(body, "now"); const expiresAt = bodyField(body, "expiresAt");
      if (typeof invitationId !== "string" || !ID.test(invitationId) || typeof email !== "string" || email.length > 254 || typeof tokenHash !== "string" || !HASH.test(tokenHash) || !isInteger(now) || !isInteger(expiresAt) || expiresAt <= now) return json({ error: "bad_request" }, 400);
      return json(createDraftInvitationForEmail(db, { invitationId, email, tokenHash, now, expiresAt }));
    }
    if (path === "/api/identity/list-invites") {
      const now = bodyField(body, "now");
      return isInteger(now) ? json({ invitations: listDraftInvitations(db, now) }) : json({ error: "bad_request" }, 400);
    }
    if (path === "/api/identity/revoke-invite") {
      const invitationId = bodyField(body, "invitationId"); const now = bodyField(body, "now");
      if (typeof invitationId !== "string" || !ID.test(invitationId) || !isInteger(now)) return json({ error: "bad_request" }, 400);
      return revokeDraftInvitation(db, invitationId, now) ? json({ ok: true }) : json({ error: "not_found" }, 404);
    }
    return json({ error: "not_found" }, 404);
  }
  return { post };
}
