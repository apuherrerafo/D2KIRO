import { afterEach, describe, expect, test } from "bun:test";
import { NextRequest } from "next/server";
import { proxy } from "./proxy";

const INTERNAL_SECRET_ENV = "INTERNAL" + "_AUTH_SECRET";
const SESSION_SECRET_ENV = "SESSION" + "_SECRET";
const ORIGINAL_INTERNAL_SECRET = process.env[INTERNAL_SECRET_ENV];
const ORIGINAL_SESSION_SECRET = process.env[SESSION_SECRET_ENV];

afterEach(() => {
  process.env[INTERNAL_SECRET_ENV] = ORIGINAL_INTERNAL_SECRET;
  process.env[SESSION_SECRET_ENV] = ORIGINAL_SESSION_SECRET;
});

describe("perímetro público de growth", () => {
  test("deja públicos sólo el contenido editorial y los artefactos SEO de soft launch", async () => {
    process.env[INTERNAL_SECRET_ENV] = "test-internal-credential-with-at-least-thirty-two-characters";
    process.env[SESSION_SECRET_ENV] = "test-session-credential-with-at-least-thirty-two-characters";
    for (const path of ["/blog", "/blog/draft-basics", "/discover", "/sitemap.xml", "/robots.txt"]) {
      const response = await proxy(new NextRequest(`http://localhost:3000${path}`));
      expect(response.status).toBe(200);
      expect(response.headers.get("x-middleware-request-x-account-token")).toBeNull();
    }
    for (const path of ["/blogger"]) {
      const response = await proxy(new NextRequest(`http://localhost:3000${path}`));
      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe("http://localhost:3000/login");
    }
    for (const path of ["/blog/draft-basics/more", "/discover/more"]) {
      const response = await proxy(new NextRequest(`http://localhost:3000${path}`));
      expect(response.status).toBe(200);
      expect(response.headers.get("location")).toBeNull();
    }
  });
});
