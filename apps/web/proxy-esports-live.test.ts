import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sealData } from "iron-session";
import { NextRequest } from "next/server";
import { sessionOptions } from "./lib/session";
import { proxy } from "./proxy";

// Soft launch: contenido y espectador siguen públicos. La puerta de Steam + invitación protege únicamente Draft Copilot.
const SESSION_KEY = "test-session-" + "credential-with-at-least-thirty-two-characters";
const INTERNAL_KEY = "test-internal-" + "credential-with-at-least-thirty-two-characters";
const MEMBER = 1001;
const STRANGER = 3003;
const KEYS = ["SESSION_SECRET", "INTERNAL_AUTH_SECRET", "PUBLIC_BASE_URL", "BETA_ALLOWED_STEAM_IDS", "BETA_ADMIN_STEAM_IDS", "BETA_ACCESS_FILE"] as const;
const original = Object.fromEntries(KEYS.map((key) => [key, process.env[key]]));
const PUBLIC_CONTENT_PATHS = [
  "/esports-live", "/esports-live?view=results", "/esports-live/series/s-live-1",
  "/blog", "/blog/patch-notes", "/discover", "/discover/teams",
];
let dir = "";

async function requestAs(accountId: number, path: string) {
  const now = Date.now();
  const sealed = await sealData({ accountId, issuedAt: now, firstLoginAt: now }, sessionOptions());
  return new NextRequest(`https://beta.example${path}`, { headers: { cookie: `d2k_session=${sealed}` } });
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "d2k-proxy-live-"));
  process.env.SESSION_SECRET = SESSION_KEY;
  process.env.INTERNAL_AUTH_SECRET = INTERNAL_KEY;
  process.env.PUBLIC_BASE_URL = "https://beta.example";
  process.env.BETA_ALLOWED_STEAM_IDS = String(MEMBER);
  process.env.BETA_ADMIN_STEAM_IDS = String(MEMBER);
  process.env.BETA_ACCESS_FILE = join(dir, "beta-access.json");
});

afterEach(() => {
  for (const key of KEYS) {
    if (original[key] === undefined) delete process.env[key];
    else process.env[key] = original[key];
  }
  rmSync(dir, { recursive: true, force: true });
});

describe("contenido público durante el soft launch", () => {
  test("sin sesión, LIVE, Blog y Discover no redirigen al login", async () => {
    for (const path of PUBLIC_CONTENT_PATHS) {
      const response = await proxy(new NextRequest(`https://beta.example${path}`));
      expect(response.status).toBe(200);
      expect(response.headers.get("location")).toBeNull();
    }
  });

  test("una sesión de alguien fuera de la beta conserva acceso al contenido público", async () => {
    for (const path of PUBLIC_CONTENT_PATHS) {
      const response = await proxy(await requestAs(STRANGER, path));
      expect(response.status).toBe(200);
      expect(response.headers.get("location")).toBeNull();
    }
  });

  test("el contenido público no recibe el token interno del motor", async () => {
    for (const path of PUBLIC_CONTENT_PATHS) {
      const response = await proxy(await requestAs(MEMBER, path));
      expect(response.status).toBe(200);
      expect(response.headers.get("x-middleware-request-x-account-token")).toBeNull();
    }
  });

  test("la portada sigue pública (ahí solo hay un Showcase sintético)", async () => {
    expect((await proxy(new NextRequest("https://beta.example/"))).status).toBe(200);
  });
});
