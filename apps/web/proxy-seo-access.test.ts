import { afterEach, describe, expect, test } from "bun:test";
import { NextRequest } from "next/server";
import robots from "./app/robots";
import sitemap from "./app/sitemap";
import { proxy } from "./proxy";

const ORIGINAL_BASE_URL = process.env.PUBLIC_BASE_URL;
const SESSION_ENV = "SESSION" + "_SECRET";
const INTERNAL_ENV = "INTERNAL" + "_AUTH_SECRET";
const ORIGINAL_SESSION = process.env[SESSION_ENV];
const ORIGINAL_INTERNAL = process.env[INTERNAL_ENV];

function restore(name: string, value: string | undefined) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

function request(path: string) {
  process.env.PUBLIC_BASE_URL = "https://example.test";
  process.env[SESSION_ENV] = "test-session-" + "credential-with-at-least-thirty-two-characters";
  process.env[INTERNAL_ENV] = "test-internal-" + "credential-with-at-least-thirty-two-characters";
  return proxy(new NextRequest(`http://localhost:3000${path}`));
}

afterEach(() => {
  restore("PUBLIC_BASE_URL", ORIGINAL_BASE_URL);
  restore(SESSION_ENV, ORIGINAL_SESSION);
  restore(INTERNAL_ENV, ORIGINAL_INTERNAL);
});

describe("superficie pública para buscadores", () => {
  test("robots, sitemap e imagen para compartir no piden sesión", async () => {
    for (const path of ["/robots.txt", "/sitemap.xml", "/opengraph-image"]) {
      expect((await request(path)).status).toBe(200);
    }
  });

  test("la apertura es exacta: nada colgado de esas rutas queda público", async () => {
    for (const path of ["/robots.txt/x", "/sitemap.xml/x", "/opengraph-image/x", "/meta"]) {
      expect((await request(path)).status).toBe(307);
    }
  });

  test("el sitemap lista solo páginas públicas y robots lo anuncia", () => {
    process.env.PUBLIC_BASE_URL = "https://example.test";
    expect(sitemap().map((entry) => entry.url)).toEqual(["https://example.test/", "https://example.test/waitlist"]);
    expect(robots().sitemap).toBe("https://example.test/sitemap.xml");
  });
});
