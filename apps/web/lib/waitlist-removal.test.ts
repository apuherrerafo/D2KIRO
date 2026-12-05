import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { confirmToken, createRemovalToken, planSignup, removeByToken } from "./waitlist-store";
import { createWaitlistHandlers } from "./waitlist-handler";

const dirs: string[] = [];
function file() { const dir = mkdtempSync(join(tmpdir(), "gg-removal-")); dirs.push(dir); return join(dir, "waitlist.json"); }
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); });

describe("waitlist removal", () => {
  test("an independent hashed link removes only its owner, including after confirmation", () => {
    const path = file();
    const first = planSignup(path, "one@example.com", 1000);
    const second = planSignup(path, "two@example.com", 1000);
    if (first.kind !== "verify" || second.kind !== "verify") throw new Error("bad fixture");
    const removal = createRemovalToken(path, first.id);
    if (!removal) throw new Error("bad fixture");
    expect(readFileSync(path, "utf8")).not.toContain(removal);
    expect(confirmToken(path, first.token, 1001).kind).toBe("verified");
    expect(removeByToken(path, "x".repeat(43))).toBe(false);
    expect(removeByToken(path, removal)).toBe(true);
    expect(removeByToken(path, removal)).toBe(false);
    expect(readFileSync(path, "utf8")).not.toContain("one@example.com");
    expect(readFileSync(path, "utf8")).toContain("two@example.com");
  });

  test("POST requires the same origin and a valid token", async () => {
    const path = file();
    const signup = planSignup(path, "one@example.com", 1000);
    if (signup.kind !== "verify") throw new Error("bad fixture");
    const token = createRemovalToken(path, signup.id);
    const handlers = createWaitlistHandlers({ env: { WAITLIST_FILE: path }, publicOrigin: "https://example.com", now: () => 1001, mailer: null });
    const request = (origin: string, value: string | null) => new Request("https://example.com/api/waitlist/remove", { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ token: value }) });
    expect((await handlers.remove(request("https://other.example", token))).status).toBe(403);
    expect((await handlers.remove(request("https://example.com", "bad"))).status).toBe(400);
    expect((await handlers.remove(request("https://example.com", token))).status).toBe(200);
    expect((await handlers.remove(request("https://example.com", token))).status).toBe(400);
  });

  test("a used link cannot remove a later registration by the same email", () => {
    const path = file();
    const first = planSignup(path, "one@example.com", 1000);
    if (first.kind !== "verify") throw new Error("bad fixture");
    const removal = createRemovalToken(path, first.id);
    if (!removal) throw new Error("bad fixture");
    expect(removeByToken(path, removal)).toBe(true);
    expect(planSignup(path, "one@example.com", 2000).kind).toBe("verify");
    expect(removeByToken(path, removal)).toBe(false);
    expect(readFileSync(path, "utf8")).toContain("one@example.com");
  });
});
