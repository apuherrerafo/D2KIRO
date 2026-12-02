import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, sep } from "node:path";

// Contrato de la feature: Design System canónico (sin segundo DS), cero red, sin frontera rota con el motor y sin
// atajos de seguridad. Se lee el código fuente, no un render: lo que importa es que nadie pueda saltárselo.
const FEATURE = join(import.meta.dir, "..");
const APP_ROUTES = join(import.meta.dir, "..", "..", "..", "app", "esports-live");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "__tests__" ? [] : files(path);
    return [path];
  });
}

const SOURCES = [...files(FEATURE), ...files(APP_ROUTES)].filter((file) => /\.(ts|tsx)$/.test(file));
const CODE = SOURCES.map((file) => readFileSync(file, "utf8")).join("\n");
const CSS = readFileSync(join(FEATURE, "esports-live.css"), "utf8");

describe("Design System: solo tokens canónicos", () => {
  test("el CSS no declara colores, propiedades propias, bucles ni duraciones sueltas", () => {
    expect(/#[0-9a-fA-F]{3,8}\b/.test(CSS)).toBe(false);
    expect(/\b(rgb|rgba|hsl|hsla)\(/.test(CSS)).toBe(false);
    expect(/(^|[{;]\s*)--[a-z][a-z0-9-]*\s*:/m.test(CSS)).toBe(false);
    expect(CSS.includes("infinite")).toBe(false);
    expect(/transition:[^;]*\s\d+(\.\d+)?m?s\b/.test(CSS)).toBe(false);
    expect(/font-family:/.test(CSS)).toBe(false);
  });

  test("solo lee tokens del alcance canónico y cada transición tiene su sustituto con movimiento reducido", () => {
    const vars = [...CSS.matchAll(/var\(--([a-z0-9-]+)\)/g)].map((match) => match[1]);
    expect(vars.length).toBeGreaterThan(0);
    for (const name of vars) expect(/^(r3|f|m)-/.test(name)).toBe(true);
    expect(CSS).toContain("@media (prefers-reduced-motion: reduce)");
  });

  test("el código no trae colores ni un catálogo de héroes propio: usa hero-media canónico", () => {
    expect(/#[0-9a-fA-F]{6}\b/.test(CODE)).toBe(false);
    expect(CODE).toContain("@/design/canonical/hero-media");
    expect(/heroes\.json/.test(CODE)).toBe(false);
  });
});

describe("seguridad y fronteras", () => {
  test("datos reales: sólo permite el proxy autenticado, sin WebSocket ni loopback", () => {
    expect(CODE).toContain('fetch("/engine/api/esports/live"');
    expect(/new WebSocket\(/.test(CODE)).toBe(false);
    expect(/127\.0\.0\.1|localhost:\d/.test(CODE)).toBe(false);
  });

  test("nunca importa del motor (apps/web no cruza a apps/engine) ni conecta V1", () => {
    expect(/from\s+["'][^"']*(apps\/engine|\.\.\/engine)/.test(CODE)).toBe(false);
    expect(/import\(\s*["'][^"']*apps\/engine/.test(CODE)).toBe(false);
    expect(/v1Client|v1Adapter|:3100/.test(CODE)).toBe(false);
  });

  test("sin HTML crudo, sin flag público y sin segunda autenticación o waitlist", () => {
    expect(CODE.includes("dangerouslySetInnerHTML")).toBe(false);
    expect(/NEXT_PUBLIC_[A-Z_]*ESPORTS/.test(CODE)).toBe(false);
    expect(/api\/auth|steam-openid|iron-session|getSession|\/api\/waitlist|WaitlistSignup/.test(CODE)).toBe(false);
  });

  test("las rutas públicas de LIVE siempre piden la proyección real; nunca activan la demostración por query o flag", () => {
    const routes = SOURCES.filter((file) => file.includes(`${sep}app${sep}esports-live${sep}`) && file.endsWith(`${sep}page.tsx`));
    expect(routes).toHaveLength(2);
    for (const file of routes) {
      const route = readFileSync(file, "utf8");
      expect(route).toContain('source="real"');
      expect(route).toContain('mode="ok"');
      expect(route).not.toContain("parseSyntheticMode");
      expect(route).not.toContain("readRealDataFlag");
    }
  });
});
