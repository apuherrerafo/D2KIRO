import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startWaitlistMaintenance } from "./waitlist-maintenance";
import { purgeAbandonedWaitlistEntries, UNVERIFIED_RETENTION_MS } from "./waitlist-store";

let dir: string;
let path: string;
const now = 1_900_000_000_000;
const entry = (id: string, status: "pending_verification" | "waitlisted", createdAt: number, expiresAt?: number) => ({ id, email: `${id}@example.com`, status, createdAt, tokens: expiresAt === undefined ? [] : [{ hash: "hash", expiresAt }], sentAt: [], ...(status === "waitlisted" ? { verifiedAt: createdAt } : {}) });
const read = () => JSON.parse(readFileSync(path, "utf8")).entries as Array<{ id: string }>;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "gg-waitlist-maintenance-")); path = join(dir, "waitlist.json"); });
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("mantenimiento de waitlist", () => {
  test("elimina solo pendientes abandonados, conservando verificados y enlaces recientes", () => {
    const old = now - UNVERIFIED_RETENTION_MS - 1;
    writeFileSync(path, JSON.stringify({ version: 1, entries: [entry("old", "pending_verification", old), entry("recent-link", "pending_verification", old, now + 1000), entry("boundary", "pending_verification", now - UNVERIFIED_RETENTION_MS), entry("verified", "waitlisted", old)] }));
    expect(purgeAbandonedWaitlistEntries(path, now)).toBe(1);
    expect(read().map((item) => item.id)).toEqual(["recent-link", "boundary", "verified"]);
    expect(purgeAbandonedWaitlistEntries(path, now)).toBe(0);
  });

  test("un archivo corrupto nunca se reemplaza por una lista vacía", () => {
    writeFileSync(path, "{invalid");
    expect(() => purgeAbandonedWaitlistEntries(path, now)).toThrow("waitlist_store_unreadable");
    expect(readFileSync(path, "utf8")).toBe("{invalid");
  });

  test("el programador está apagado por defecto y requiere archivo persistente en producción", () => {
    expect(startWaitlistMaintenance({ WAITLIST_FILE: path })).toBeNull();
    expect(startWaitlistMaintenance({ WAITLIST_MAINTENANCE: "on", NODE_ENV: "production" })).toBeNull();
  });
});
