import { describe, expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { drizzle } from "drizzle-orm/bun-sqlite";
import * as schema from "./schema";
import { activateEmail, createDraftInvitation, createDraftInvitationForEmail, createOrRefreshRegistration, getDraftAccess, linkSteamAccount, listDraftInvitations, purgeExpiredIdentityData, redeemDraftInvitation, revokeDraftInvitation, unsubscribeIdentityMember } from "./identity-store";
import { importLegacyWaitlist } from "./legacy-waitlist-import";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

function createTestStore() {
  const sqlite = new Database(":memory:");
  sqlite.exec(`
    CREATE TABLE accounts (steam_account_id INTEGER PRIMARY KEY, personal_baseline_winrate REAL, created_at TEXT NOT NULL);
    CREATE TABLE identity_members (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, status TEXT NOT NULL, created_at INTEGER NOT NULL, activated_at INTEGER, steam_account_id INTEGER UNIQUE, unsubscribed_at INTEGER, purge_after INTEGER);
    CREATE TABLE identity_tokens (hash TEXT PRIMARY KEY, member_id TEXT NOT NULL, purpose TEXT NOT NULL, expires_at INTEGER NOT NULL, used_at INTEGER, revoked_at INTEGER, created_at INTEGER NOT NULL);
    CREATE TABLE draft_invitations (id TEXT PRIMARY KEY, member_id TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, used_at INTEGER, revoked_at INTEGER);
    CREATE TABLE draft_access_grants (member_id TEXT PRIMARY KEY, invitation_id TEXT NOT NULL UNIQUE, granted_at INTEGER NOT NULL, revoked_at INTEGER);
    CREATE TABLE hero_pool (account_id INTEGER NOT NULL, hero_id INTEGER NOT NULL, source TEXT NOT NULL, personal_winrate REAL, personal_games INTEGER NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE team_groups (id INTEGER PRIMARY KEY, account_id INTEGER, name TEXT NOT NULL, party_size INTEGER NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE team_members (id INTEGER PRIMARY KEY, team_group_id INTEGER NOT NULL, slot INTEGER NOT NULL, position INTEGER, name TEXT NOT NULL, hero_pool TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE team_member_position_pools (member_id INTEGER NOT NULL, position INTEGER NOT NULL, hero_pool TEXT NOT NULL, version INTEGER NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE recommendation_feedback (id INTEGER PRIMARY KEY, session_id TEXT NOT NULL, hero_id INTEGER NOT NULL, target_position INTEGER, rating TEXT NOT NULL, reason TEXT, comment TEXT, state_identity TEXT, ruleset_id TEXT, ruleset_version TEXT, account_id INTEGER, created_at TEXT NOT NULL);
    CREATE TABLE live_gsi_links (live_id TEXT PRIMARY KEY, account_id INTEGER NOT NULL, token_hash TEXT NOT NULL, session_id TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL);
  `);
  return drizzle(sqlite, { schema });
}

function fixture(value: string): string { return value; }

describe("identity store", () => {
  test("activation is one-use, binds Steam only after activation, and keeps public session separate from Draft access", () => {
    const db = createTestStore();
    const registration = createOrRefreshRegistration(db, { email: "player@example.com", tokenHash: fixture("activation-a"), now: 100, expiresAt: 200, memberId: "member-a" });
    expect(registration.kind).toBe("pending");
    expect(linkSteamAccount(db, "member-a", 42, 150)).toEqual({ kind: "not_activated" });
    expect(activateEmail(db, "activation-a", 199)).toEqual({ kind: "activated", memberId: "member-a" });
    expect(activateEmail(db, "activation-a", 199)).toEqual({ kind: "used" });
    expect(linkSteamAccount(db, "member-a", 42, 200)).toEqual({ kind: "linked", memberId: "member-a" });
    expect(getDraftAccess(db, 42, 201)).toEqual({ kind: "not_admitted" });
  });

  test("an invitation changes valid -> used and a revoked grant immediately loses Draft access", () => {
    const db = createTestStore();
    createOrRefreshRegistration(db, { email: "player@example.com", tokenHash: fixture("activation-a"), now: 100, expiresAt: 200, memberId: "member-a" });
    activateEmail(db, "activation-a", 110);
    linkSteamAccount(db, "member-a", 42, 120);
    expect(createDraftInvitation(db, { invitationId: "invite-a", memberId: "member-a", tokenHash: fixture("invite-token"), now: 130, expiresAt: 200 })).toEqual({ kind: "valid" });
    expect(redeemDraftInvitation(db, "invite-token", 150)).toEqual({ kind: "admitted", memberId: "member-a" });
    expect(redeemDraftInvitation(db, "invite-token", 150)).toEqual({ kind: "used" });
    expect(getDraftAccess(db, 42, 151)).toEqual({ kind: "admitted", memberId: "member-a" });
    expect(revokeDraftInvitation(db, "invite-a", 160)).toBe(true);
    expect(getDraftAccess(db, 42, 161)).toEqual({ kind: "not_admitted" });
  });

  test("admin sees the explicit invitation lifecycle without Steam identifiers", () => {
    const db = createTestStore();
    createOrRefreshRegistration(db, { email: "player@example.com", tokenHash: fixture("activation-a"), now: 1, expiresAt: 10, memberId: "member-a" });
    activateEmail(db, "activation-a", 2); linkSteamAccount(db, "member-a", 42, 3);
    expect(createDraftInvitationForEmail(db, { invitationId: "invite-a", email: "player@example.com", tokenHash: fixture("invite-a-token"), now: 4, expiresAt: 10 })).toEqual({ kind: "valid", memberId: "member-a" });
    expect(listDraftInvitations(db, 5)).toEqual([{ id: "invite-a", email: "player@example.com", status: "valid", createdAt: 4, expiresAt: 10 }]);
    expect(listDraftInvitations(db, 10)[0]?.status).toBe("expired");
  });

  test("expired tokens and purged personal data never become access", () => {
    const db = createTestStore();
    createOrRefreshRegistration(db, { email: "expired@example.com", tokenHash: fixture("expired"), now: 1, expiresAt: 2, memberId: "member-expired" });
    expect(activateEmail(db, "expired", 2)).toEqual({ kind: "expired" });
    expect(purgeExpiredIdentityData(db, 2 + 31 * 24 * 60 * 60 * 1000)).toBe(1);
    expect(activateEmail(db, "expired", 3)).toEqual({ kind: "invalid" });
  });

  test("purge removes every token, invitation and grant that belongs to the expired identity", () => {
    const db = createTestStore();
    createOrRefreshRegistration(db, { email: "purge@example.com", tokenHash: fixture("activation-purge"), now: 1, expiresAt: 100, memberId: "member-purge" });
    activateEmail(db, "activation-purge", 2);
    linkSteamAccount(db, "member-purge", 42, 3);
    createDraftInvitation(db, { invitationId: "invite-purge", memberId: "member-purge", tokenHash: fixture("invite-purge-token"), now: 4, expiresAt: 100 });
    redeemDraftInvitation(db, "invite-purge-token", 5);
    unsubscribeIdentityMember(db, "member-purge", 6);

    expect(purgeExpiredIdentityData(db, 6 + 31 * 24 * 60 * 60 * 1000)).toBe(1);
    expect(db.select().from(schema.identityMembers).all()).toHaveLength(0);
    expect(db.select().from(schema.identityTokens).all()).toHaveLength(0);
    expect(db.select().from(schema.draftInvitations).all()).toHaveLength(0);
    expect(db.select().from(schema.draftAccessGrants).all()).toHaveLength(0);
  });

  test("imports PR #176 JSON only once and preserves activation dates", () => {
    const directory = mkdtempSync(join(tmpdir(), "identity-import-"));
    const source = join(directory, "waitlist.json");
    writeFileSync(source, JSON.stringify({ version: 1, entries: [{ id: "legacy-a", email: "legacy@example.com", status: "waitlisted", createdAt: 10, verifiedAt: 20, tokens: [] }] }));
    const db = createTestStore();
    expect(importLegacyWaitlist(db, source, 100)).toBe(1);
    expect(importLegacyWaitlist(db, source, 100)).toBe(0);
    expect(db.select().from(schema.identityMembers).all()).toMatchObject([{ id: "legacy-a", status: "activated", createdAt: 10, activatedAt: 20 }]);
    rmSync(directory, { recursive: true, force: true });
  });
});
