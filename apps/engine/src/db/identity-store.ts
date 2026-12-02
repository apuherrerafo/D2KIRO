import { and, eq, inArray, isNull, lt } from "drizzle-orm";
import type { BunSQLiteDatabase } from "drizzle-orm/bun-sqlite";
import { accounts, draftAccessGrants, draftInvitations, heroPool, identityMembers, identityTokens, liveGsiLinks, recommendationFeedback, teamGroups, teamMemberPositionPools, teamMembers } from "./schema";

type Db<TSchema extends Record<string, unknown>> = BunSQLiteDatabase<TSchema>;
const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

export interface RegistrationInput { email: string; tokenHash: string; now: number; expiresAt: number; memberId: string }

export function createOrRefreshRegistration<TSchema extends Record<string, unknown>>(db: Db<TSchema>, input: RegistrationInput): { kind: "pending" | "activated"; memberId: string } {
  const existing = db.select().from(identityMembers).where(eq(identityMembers.email, input.email)).limit(1).all()[0];
  if (existing?.status === "activated") return { kind: "activated", memberId: existing.id };
  const memberId = existing?.id ?? input.memberId;
  db.transaction((tx) => {
    if (existing === undefined) tx.insert(identityMembers).values({ id: memberId, email: input.email, status: "pending", createdAt: input.now, purgeAfter: input.now + RETENTION_MS }).run();
    else tx.update(identityTokens).set({ revokedAt: input.now }).where(and(eq(identityTokens.memberId, memberId), isNull(identityTokens.usedAt), isNull(identityTokens.revokedAt))).run();
    tx.insert(identityTokens).values({ hash: input.tokenHash, memberId, purpose: "activation", createdAt: input.now, expiresAt: input.expiresAt }).run();
  });
  return { kind: "pending", memberId };
}

export function activateEmail<TSchema extends Record<string, unknown>>(db: Db<TSchema>, hash: string, now: number): { kind: "activated"; memberId: string } | { kind: "expired" | "used" | "invalid" } {
  const token = db.select().from(identityTokens).where(eq(identityTokens.hash, hash)).limit(1).all()[0];
  if (token === undefined || token.revokedAt !== null) return { kind: "invalid" };
  if (token.usedAt !== null) return { kind: "used" };
  if (now >= token.expiresAt) return { kind: "expired" };
  db.transaction((tx) => {
    tx.update(identityTokens).set({ usedAt: now }).where(eq(identityTokens.hash, hash)).run();
    tx.update(identityMembers).set({ status: "activated", activatedAt: now, purgeAfter: null }).where(eq(identityMembers.id, token.memberId)).run();
  });
  return { kind: "activated", memberId: token.memberId };
}

export function linkSteamAccount<TSchema extends Record<string, unknown>>(db: Db<TSchema>, memberId: string, steamAccountId: number, now: number): { kind: "linked"; memberId: string } | { kind: "not_activated" | "steam_already_linked" | "not_found" } {
  const member = db.select().from(identityMembers).where(eq(identityMembers.id, memberId)).limit(1).all()[0];
  if (member === undefined || member.status === "deleted") return { kind: "not_found" };
  if (member.status !== "activated") return { kind: "not_activated" };
  if (member.steamAccountId !== null && member.steamAccountId !== steamAccountId) return { kind: "steam_already_linked" };
  const owner = db.select().from(identityMembers).where(eq(identityMembers.steamAccountId, steamAccountId)).limit(1).all()[0];
  if (owner !== undefined && owner.id !== memberId) return { kind: "steam_already_linked" };
  db.transaction((tx) => {
    tx.insert(accounts).values({ steamAccountId, createdAt: new Date(now).toISOString() }).onConflictDoNothing().run();
    tx.update(identityMembers).set({ steamAccountId }).where(eq(identityMembers.id, memberId)).run();
  });
  return { kind: "linked", memberId };
}

export function createDraftInvitation<TSchema extends Record<string, unknown>>(db: Db<TSchema>, input: { invitationId: string; memberId: string; tokenHash: string; now: number; expiresAt: number }): { kind: "valid" } | { kind: "not_eligible" } {
  const member = db.select().from(identityMembers).where(eq(identityMembers.id, input.memberId)).limit(1).all()[0];
  if (member?.status !== "activated" || member.steamAccountId === null || member.unsubscribedAt !== null) return { kind: "not_eligible" };
  db.insert(draftInvitations).values({ id: input.invitationId, memberId: input.memberId, tokenHash: input.tokenHash, createdAt: input.now, expiresAt: input.expiresAt }).run();
  return { kind: "valid" };
}

export function createDraftInvitationForEmail<TSchema extends Record<string, unknown>>(db: Db<TSchema>, input: { invitationId: string; email: string; tokenHash: string; now: number; expiresAt: number }): { kind: "valid"; memberId: string } | { kind: "not_eligible" | "not_found" } {
  const member = db.select().from(identityMembers).where(eq(identityMembers.email, input.email)).limit(1).all()[0];
  if (member === undefined) return { kind: "not_found" };
  const created = createDraftInvitation(db, { ...input, memberId: member.id });
  return created.kind === "valid" ? { kind: "valid", memberId: member.id } : created;
}

export interface AdminInvitation { id: string; email: string; status: "valid" | "expired" | "revoked" | "used"; createdAt: number; expiresAt: number }

export function listDraftInvitations<TSchema extends Record<string, unknown>>(db: Db<TSchema>, now: number): AdminInvitation[] {
  return db.select({ invitation: draftInvitations, email: identityMembers.email })
    .from(draftInvitations)
    .innerJoin(identityMembers, eq(draftInvitations.memberId, identityMembers.id))
    .all()
    .map(({ invitation, email }) => {
    const status = invitation.revokedAt !== null ? "revoked" : invitation.usedAt !== null ? "used" : now >= invitation.expiresAt ? "expired" : "valid";
    return { id: invitation.id, email, status, createdAt: invitation.createdAt, expiresAt: invitation.expiresAt };
  });
}

export function redeemDraftInvitation<TSchema extends Record<string, unknown>>(db: Db<TSchema>, tokenHash: string, now: number): { kind: "admitted"; memberId: string } | { kind: "expired" | "revoked" | "used" | "invalid" } {
  const invitation = db.select().from(draftInvitations).where(eq(draftInvitations.tokenHash, tokenHash)).limit(1).all()[0];
  if (invitation === undefined) return { kind: "invalid" };
  if (invitation.revokedAt !== null) return { kind: "revoked" };
  if (invitation.usedAt !== null) return { kind: "used" };
  if (now >= invitation.expiresAt) return { kind: "expired" };
  const member = db.select().from(identityMembers).where(eq(identityMembers.id, invitation.memberId)).limit(1).all()[0];
  if (member === undefined || member.unsubscribedAt !== null) return { kind: "revoked" };
  db.transaction((tx) => {
    tx.update(draftInvitations).set({ usedAt: now }).where(eq(draftInvitations.id, invitation.id)).run();
    tx.insert(draftAccessGrants).values({ memberId: invitation.memberId, invitationId: invitation.id, grantedAt: now }).onConflictDoUpdate({ target: draftAccessGrants.memberId, set: { invitationId: invitation.id, grantedAt: now, revokedAt: null } }).run();
  });
  return { kind: "admitted", memberId: invitation.memberId };
}

export function revokeDraftInvitation<TSchema extends Record<string, unknown>>(db: Db<TSchema>, invitationId: string, now: number): boolean {
  const invitation = db.select().from(draftInvitations).where(eq(draftInvitations.id, invitationId)).limit(1).all()[0];
  if (invitation === undefined || invitation.revokedAt !== null) return false;
  db.transaction((tx) => {
    tx.update(draftInvitations).set({ revokedAt: now }).where(eq(draftInvitations.id, invitationId)).run();
    tx.update(draftAccessGrants).set({ revokedAt: now }).where(eq(draftAccessGrants.invitationId, invitationId)).run();
  });
  return true;
}

export function getDraftAccess<TSchema extends Record<string, unknown>>(db: Db<TSchema>, steamAccountId: number, _now: number): { kind: "admitted"; memberId: string } | { kind: "not_admitted" } {
  const member = db.select().from(identityMembers).where(eq(identityMembers.steamAccountId, steamAccountId)).limit(1).all()[0];
  if (member === undefined || member.status !== "activated" || member.unsubscribedAt !== null) return { kind: "not_admitted" };
  const grant = db.select().from(draftAccessGrants).where(and(eq(draftAccessGrants.memberId, member.id), isNull(draftAccessGrants.revokedAt))).limit(1).all()[0];
  return grant === undefined ? { kind: "not_admitted" } : { kind: "admitted", memberId: member.id };
}

/** Stops non-essential mail and immediately removes Draft access. The retained record is purged by the scheduled job. */
export function unsubscribeIdentityMember<TSchema extends Record<string, unknown>>(db: Db<TSchema>, memberId: string, now: number): boolean {
  const member = db.select({ id: identityMembers.id }).from(identityMembers).where(eq(identityMembers.id, memberId)).limit(1).all()[0];
  if (member === undefined) return false;
  db.transaction((tx) => {
    tx.update(identityMembers).set({ unsubscribedAt: now, purgeAfter: now + RETENTION_MS }).where(eq(identityMembers.id, memberId)).run();
    tx.update(draftInvitations).set({ revokedAt: now }).where(and(eq(draftInvitations.memberId, memberId), isNull(draftInvitations.usedAt), isNull(draftInvitations.revokedAt))).run();
    tx.update(draftAccessGrants).set({ revokedAt: now }).where(and(eq(draftAccessGrants.memberId, memberId), isNull(draftAccessGrants.revokedAt))).run();
  });
  return true;
}

function memberIdForSteam<TSchema extends Record<string, unknown>>(db: Db<TSchema>, steamAccountId: number): string | null {
  return db.select({ id: identityMembers.id }).from(identityMembers).where(eq(identityMembers.steamAccountId, steamAccountId)).limit(1).all()[0]?.id ?? null;
}

export function unsubscribeIdentityBySteam<TSchema extends Record<string, unknown>>(db: Db<TSchema>, steamAccountId: number, now: number): boolean {
  const memberId = memberIdForSteam(db, steamAccountId); return memberId !== null && unsubscribeIdentityMember(db, memberId, now);
}

/** Explicit account deletion. Related hashes/grants go first so the member row is irrecoverably removed. */
export function deleteIdentityMember<TSchema extends Record<string, unknown>>(db: Db<TSchema>, memberId: string): boolean {
  const member = db.select({ id: identityMembers.id, steamAccountId: identityMembers.steamAccountId }).from(identityMembers).where(eq(identityMembers.id, memberId)).limit(1).all()[0];
  if (member === undefined) return false;
  db.transaction((tx) => {
    tx.delete(identityTokens).where(eq(identityTokens.memberId, memberId)).run();
    tx.delete(draftAccessGrants).where(eq(draftAccessGrants.memberId, memberId)).run();
    tx.delete(draftInvitations).where(eq(draftInvitations.memberId, memberId)).run();
    tx.delete(identityMembers).where(eq(identityMembers.id, memberId)).run();
    if (member.steamAccountId !== null) {
      const groups = tx.select({ id: teamGroups.id }).from(teamGroups).where(eq(teamGroups.accountId, member.steamAccountId)).all().map((row) => row.id);
      if (groups.length > 0) {
        const members = tx.select({ id: teamMembers.id }).from(teamMembers).where(inArray(teamMembers.teamGroupId, groups)).all().map((row) => row.id);
        if (members.length > 0) tx.delete(teamMemberPositionPools).where(inArray(teamMemberPositionPools.memberId, members)).run();
        tx.delete(teamMembers).where(inArray(teamMembers.teamGroupId, groups)).run();
      }
      tx.delete(teamGroups).where(eq(teamGroups.accountId, member.steamAccountId)).run();
      tx.delete(heroPool).where(eq(heroPool.accountId, member.steamAccountId)).run();
      tx.delete(recommendationFeedback).where(eq(recommendationFeedback.accountId, member.steamAccountId)).run();
      tx.delete(liveGsiLinks).where(eq(liveGsiLinks.accountId, member.steamAccountId)).run();
      tx.delete(accounts).where(eq(accounts.steamAccountId, member.steamAccountId)).run();
    }
  });
  return true;
}

export function deleteIdentityBySteam<TSchema extends Record<string, unknown>>(db: Db<TSchema>, steamAccountId: number): boolean {
  const memberId = memberIdForSteam(db, steamAccountId); return memberId !== null && deleteIdentityMember(db, memberId);
}

export function purgeExpiredIdentityData<TSchema extends Record<string, unknown>>(db: Db<TSchema>, now: number): number {
  const members = db.select({ id: identityMembers.id }).from(identityMembers)
    .where(and(lt(identityMembers.purgeAfter, now))).all();
  for (const member of members) deleteIdentityMember(db, member.id);
  return members.length;
}
