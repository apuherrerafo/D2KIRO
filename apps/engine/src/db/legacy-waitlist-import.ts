import { readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import type { BunSQLiteDatabase } from "drizzle-orm/bun-sqlite";
import { identityMembers, identityTokens } from "./schema";

type Db<TSchema extends Record<string, unknown>> = BunSQLiteDatabase<TSchema>;

interface LegacyToken { hash: string; expiresAt: number }
interface LegacyEntry { id: string; email: string; status: "pending_verification" | "waitlisted"; createdAt: number; verifiedAt?: number; tokens: LegacyToken[] }
interface LegacyFile { version: 1; entries: LegacyEntry[] }

function isLegacyEntry(value: unknown): value is LegacyEntry {
  if (typeof value !== "object" || value === null) return false;
  const entry = value as Record<string, unknown>;
  return typeof entry.id === "string" && typeof entry.email === "string" && (entry.status === "pending_verification" || entry.status === "waitlisted")
    && typeof entry.createdAt === "number" && Array.isArray(entry.tokens)
    && entry.tokens.every((token) => typeof token === "object" && token !== null && typeof (token as LegacyToken).hash === "string" && typeof (token as LegacyToken).expiresAt === "number");
}

/** One-time, idempotent importer for PR #176's JSON store. It never logs emails/tokens and leaves an existing DB member authoritative. */
export function importLegacyWaitlist<TSchema extends Record<string, unknown>>(db: Db<TSchema>, filePath: string, now: number): number {
  const parsed = JSON.parse(readFileSync(filePath, "utf8")) as Partial<LegacyFile>;
  if (parsed.version !== 1 || !Array.isArray(parsed.entries) || !parsed.entries.every(isLegacyEntry)) throw new Error("legacy_waitlist_unreadable");
  const entries = parsed.entries as LegacyEntry[];
  let imported = 0;
  db.transaction((tx) => {
    for (const entry of entries) {
      const status = entry.status === "waitlisted" ? "activated" as const : "pending" as const;
      const exists = tx.select({ id: identityMembers.id }).from(identityMembers).where(eq(identityMembers.email, entry.email)).limit(1).all()[0];
      if (exists !== undefined) continue;
      tx.insert(identityMembers).values({
        id: entry.id, email: entry.email, status, createdAt: entry.createdAt,
        activatedAt: status === "activated" ? entry.verifiedAt ?? entry.createdAt : null,
        purgeAfter: status === "pending" ? now + 30 * 24 * 60 * 60 * 1000 : null,
      }).run();
      imported += 1;
      if (status === "pending") {
        for (const token of entry.tokens) tx.insert(identityTokens).values({ hash: token.hash, memberId: entry.id, purpose: "activation", createdAt: entry.createdAt, expiresAt: token.expiresAt }).onConflictDoNothing().run();
      }
    }
  });
  return imported;
}
