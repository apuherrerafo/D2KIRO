import { createHash } from "node:crypto";

type IdentityReply = { kind: string; memberId?: string };
export type DraftInvitation = { id: string; email: string; status: "valid" | "expired" | "revoked" | "used"; createdAt: number; expiresAt: number };

function internalUrl(): string | null {
  const raw = process.env.ENGINE_INTERNAL_URL;
  const secret = process.env.INTERNAL_AUTH_SECRET;
  return raw && secret && secret.length >= 32 ? raw : null;
}

async function post<T = IdentityReply>(path: string, body: Record<string, unknown>): Promise<T | null> {
  const base = internalUrl();
  const secret = process.env.INTERNAL_AUTH_SECRET;
  if (base === null || secret === undefined) return null;
  try {
    const response = await fetch(new URL(path, base), { method: "POST", headers: { "content-type": "application/json", "x-identity-internal-auth": secret }, body: JSON.stringify(body), cache: "no-store" });
    return response.ok ? await response.json() as T : null;
  } catch { return null; }
}

export function hashIdentityToken(token: string): string { return createHash("sha256").update(token).digest("hex"); }

export function registerEmail(input: { email: string; token: string; memberId: string; now: number; expiresAt: number }) {
  return post("/api/identity/register", { email: input.email, tokenHash: hashIdentityToken(input.token), memberId: input.memberId, now: input.now, expiresAt: input.expiresAt });
}

export function activateEmailToken(token: string, now: number) { return post("/api/identity/activate", { tokenHash: hashIdentityToken(token), now }); }
export function bindActivatedMember(memberId: string, accountId: number, now: number) { return post("/api/identity/link-steam", { memberId, accountId, now }); }
export function hasDraftAccess(accountId: number) { return post("/api/identity/draft-access", { accountId }); }
export function createDraftInvitationForEmail(input: { email: string; token: string; invitationId: string; now: number; expiresAt: number }) { return post("/api/identity/invite-by-email", { email: input.email, tokenHash: hashIdentityToken(input.token), invitationId: input.invitationId, now: input.now, expiresAt: input.expiresAt }); }
export function listDraftInvitations(now: number) { return post<{ invitations: DraftInvitation[] }>("/api/identity/list-invites", { now }); }
export function redeemDraftInvitation(token: string, now: number) { return post("/api/identity/redeem", { tokenHash: hashIdentityToken(token), now }); }
export function revokeDraftInvitation(invitationId: string, now: number) { return post("/api/identity/revoke-invite", { invitationId, now }); }
export function unsubscribeIdentity(memberId: string, now: number) { return post("/api/identity/unsubscribe", { memberId, now }); }
export function deleteIdentity(memberId: string) { return post("/api/identity/delete", { memberId }); }
export function unsubscribeIdentityAccount(accountId: number, now: number) { return post("/api/identity/unsubscribe-account", { accountId, now }); }
export function deleteIdentityAccount(accountId: number) { return post("/api/identity/delete-account", { accountId }); }
