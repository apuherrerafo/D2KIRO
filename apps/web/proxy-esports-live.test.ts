import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sealData } from "iron-session";
import { NextRequest } from "next/server";
import { sessionOptions } from "./lib/session";
import { proxy } from "./proxy";

// D2KIRO LIVE no es público: la puerta es la del servidor (sesión de Steam + acceso a la beta en `proxy.ts`), la misma
// que el resto del producto. Ningún control de frontend sustituye a esta.
const SESSION_KEY = "test-session-" + "credential-with-at-least-thirty-two-characters";
const INTERNAL_KEY = "test-internal-" + "credential-with-at-least-thirty-two-characters";
const MEMBER = 1001;
const STRANGER = 3003;
const KEYS = ["SESSION_SECRET", "INTERNAL_AUTH_SECRET", "PUBLIC_BASE_URL", "BETA_ALLOWED_STEAM_IDS", "BETA_ADMIN_STEAM_IDS", "BETA_ACCESS_FILE"] as const;
const original = Object.fromEntries(KEYS.map((key) => [key, process.env[key]]));
const LIVE_PATHS = ["/esports-live", "/esports-live?view=results", "/esports-live/series/s-live-1"];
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

describe("D2KIRO LIVE detrás de la puerta del servidor", () => {
  test("sin sesión, cada ruta de LIVE redirige al login", async () => {
    for (const path of LIVE_PATHS) {
      const response = await proxy(new NextRequest(`https://beta.example${path}`));
      expect(response.status).toBe(307);
      expect(new URL(response.headers.get("location") ?? "").pathname).toBe("/login");
    }
  });

  test("una sesión de alguien fuera de la beta se corta y va a «acceso pendiente»", async () => {
    for (const path of LIVE_PATHS) {
      const response = await proxy(await requestAs(STRANGER, path));
      expect(response.status).toBe(307);
      expect(new URL(response.headers.get("location") ?? "").pathname).toBe("/access-denied");
    }
  });

  test("un miembro de la beta entra, y LIVE no recibe el token interno del motor", async () => {
    for (const path of LIVE_PATHS) {
      const response = await proxy(await requestAs(MEMBER, path));
      expect(response.status).toBe(200);
      expect(response.headers.get("x-middleware-request-x-account-token")).toBeNull();
    }
  });

  test("la portada sigue pública (ahí solo hay un Showcase sintético)", async () => {
    expect((await proxy(new NextRequest("https://beta.example/"))).status).toBe(200);
  });
});
