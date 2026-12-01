import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Higiene de los módulos de descubrimiento y resolución. La red vive en un solo archivo (discovery/fetch.ts); el resto
// es puro: reloj, red y temporizador se inyectan. Ningún secreto, ninguna variable de entorno, ninguna escritura.
const ROOT = join(import.meta.dir, "..");
const DIRS = ["discovery", "resolver"];

function files(): { path: string; text: string }[] {
  return DIRS.flatMap((dir) =>
    readdirSync(join(ROOT, dir))
      .filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"))
      .map((name) => ({ path: `${dir}/${name}`, text: readFileSync(join(ROOT, dir, name), "utf8") })),
  );
}

describe("módulos de descubrimiento y resolución", () => {
  test("hay archivos que revisar", () => {
    expect(files().length).toBeGreaterThan(8);
  });

  test("sólo discovery/fetch.ts toca la red", () => {
    const network = [/\bfetch\s*\(/, /XMLHttpRequest/, /\bWebSocket\b/, /node:(http|https|net|dgram|tls)/, /Bun\.(serve|connect|fetch)/];
    for (const { path, text } of files().filter((file) => file.path !== "discovery/fetch.ts")) {
      for (const pattern of network) expect({ path, hit: pattern.test(text) }).toEqual({ path, hit: false });
    }
  });

  test("sin reloj propio, azar, entorno, registro, archivos ni secretos", () => {
    const banned = [/Date\.now|new Date\(\)/, /Math\.random/, /process\./, /\bconsole\./, /node:fs/, /Bun\.(file|write)/, /\.reveal\s*\(/, /\b(api[_-]?key|secret|password|bearer|authorization)\b\s*[:=]/i];
    for (const { path, text } of files()) {
      for (const pattern of banned) expect({ path, pattern: String(pattern), hit: pattern.test(text) }).toMatchObject({ hit: false });
    }
  });

  test("sólo importan contratos, adaptadores y su propio módulo", () => {
    for (const { path, text } of files()) {
      for (const match of text.matchAll(/^(?:import|export)[^;]*?from "([^"]+)";/gm)) {
        expect({ path, specifier: match[1] }).toEqual({ path, specifier: expect.stringMatching(/^(\.\/|\.\.\/(contracts|adapters)(\/[a-z-]+)?$)/) });
      }
    }
  });

  test("las URLs de red son exactamente las dos fuentes aprobadas", () => {
    const urls = files().flatMap(({ text }) => [...text.matchAll(/https?:\/\/[^\s"'`)]+/g)].map((match) => match[0]));
    expect([...new Set(urls)].sort()).toEqual(["https://api.opendota.com/api/leagues", "https://www.dota2.com/webapi/IDOTA2League/GetLeagueInfoList/v001"]);
  });
});
