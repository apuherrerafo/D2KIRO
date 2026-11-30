import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Comprobaciones estáticas y offline sobre el propio módulo (I11, I12, sin red, sin importar otros módulos del motor).
// Leen sólo archivos locales del módulo esports. No hacen peticiones ni leen credenciales.

const ESPORTS_DIR = join(import.meta.dir, "..");

function listTsFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...listTsFiles(fullPath));
    else if (entry.name.endsWith(".ts")) files.push(fullPath);
  }
  return files;
}

function readAll(dir: string): { path: string; text: string }[] {
  return listTsFiles(dir).map((path) => ({ path, text: readFileSync(path, "utf8") }));
}

const SOURCES = [...readAll(join(ESPORTS_DIR, "contracts")), ...readAll(join(ESPORTS_DIR, "fixtures"))];
const TESTS = readAll(join(ESPORTS_DIR, "tests"));

describe("módulo esports — higiene", () => {
  test("hay archivos que revisar", () => {
    expect(SOURCES.length).toBeGreaterThan(0);
    expect(TESTS.length).toBeGreaterThan(0);
  });

  test("sin peticiones de red ni primitivas de red en contratos y fixtures", () => {
    const network = [/\bfetch\s*\(/, /XMLHttpRequest/, /node:(http|https|net|dgram|tls)/, /\bWebSocket\b/, /Bun\.(serve|connect|fetch)/];
    for (const { path, text } of SOURCES) {
      for (const pattern of network) expect({ path, hit: pattern.test(text) }).toEqual({ path, hit: false });
    }
  });

  test("las pruebas sólo importan bun:test, node:fs, node:path y el propio módulo", () => {
    const allowed = [/^bun:test$/, /^node:fs$/, /^node:path$/, /^\.\.\/contracts$/, /^\.\.\/fixtures$/];
    for (const { path, text } of TESTS) {
      for (const match of text.matchAll(/^import[^;]*?from "([^"]+)";/gm)) {
        const specifier = match[1] ?? "";
        expect({ path, specifier, ok: allowed.some((pattern) => pattern.test(specifier)) }).toEqual({ path, specifier, ok: true });
      }
    }
  });

  test("contratos y fixtures no importan recomendaciones, scoring, live ni otros módulos del motor", () => {
    for (const { path, text } of SOURCES) {
      for (const match of text.matchAll(/^(?:import|export)[^;]*?from "([^"]+)";/gm)) {
        const specifier = match[1] ?? "";
        const isLocal = specifier.startsWith("./") || specifier.startsWith("../contracts");
        expect({ path, specifier, ok: isLocal }).toEqual({ path, specifier, ok: true });
      }
    }
  });

  test("I11: sin credenciales ni tokens en el código", () => {
    const secrets = [/\b(api[_-]?key|secret|password|bearer|authorization)\b\s*[:=]/i, /\btoken\b\s*[:=]/i, /\b[A-Fa-f0-9]{32}\b/, /process\.env/];
    for (const { path, text } of SOURCES) {
      for (const pattern of secrets) expect({ path, hit: pattern.test(text) }).toEqual({ path, hit: false });
    }
  });

  test("I11: toda URL de los fixtures usa el dominio reservado .invalid", () => {
    for (const { path, text } of SOURCES) {
      for (const match of text.matchAll(/https?:\/\/[^\s"'`]+/g)) {
        const url = match[0] ?? "";
        const host = (url.split("/")[2] ?? "").toLowerCase();
        expect({ path, host, ok: host.endsWith(".invalid") }).toEqual({ path, host, ok: true });
      }
    }
  });

  test("I12: sin lógica de scoring ni recomendaciones en contratos y fixtures", () => {
    for (const { path, text } of SOURCES) {
      expect({ path, hit: /\b(score[A-Z]\w*|scoring|recommend\w*|suggest\w*)\b/.test(text) }).toEqual({ path, hit: false });
    }
  });
});
