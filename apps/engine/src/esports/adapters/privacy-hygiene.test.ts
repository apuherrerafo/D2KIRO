import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { utcTimestamp } from "../contracts";
import { adaptSteamLiveLeagueGames } from "./steam-live";
import { envelope, game } from "./raw/steam";

const AT = utcTimestamp("2030-01-02T12:20:00Z");
// Identificadores de cuenta sintéticos y reconocibles, válidos e inválidos.
const ACCOUNTS = [987654321, 4999999991, -987654322];
const NAME = "synthetic-secret-alias";

const PLAYERS = ACCOUNTS.flatMap((account_id) => [
  { account_id, name: NAME, team: 0, hero_id: -1 },
  { account_id, name: NAME, team: "x" },
  { account_id, name: NAME, team: 4 },
]);

const HOSTILE = envelope(
  game(1, {
    players: PLAYERS,
    scoreboard: { radiant: { players: [...PLAYERS, { account_id: "987654323", kills: -1 }] }, dire: "987654321" },
  }),
  game(2, { players: PLAYERS }),
);

describe("datos de cuenta", () => {
  test("ningún rechazo contiene account_id ni nombres de la entrada", () => {
    const { rejections } = adaptSteamLiveLeagueGames(HOSTILE, AT);
    expect(rejections.length).toBeGreaterThan(10);
    const serialized = JSON.stringify(rejections);
    for (const value of ["987654321", "4999999991", "987654322", "987654323", NAME]) {
      expect(serialized).not.toContain(value);
    }
    for (const rejection of rejections) {
      expect(Object.keys(rejection).sort()).toEqual(["code", "path"]);
      expect(rejection.path).toMatch(/^\$(\.[a-z_]+[0-9]?|\[\d{1,3}\])*$/);
    }
  });

  test("un cuerpo truncado no se cita", () => {
    const result = adaptSteamLiveLeagueGames(HOSTILE.slice(0, -5), AT);
    expect(result.rejections).toEqual([{ code: "invalid_json", path: "$" }]);
  });

  test("no se emite ningún nombre de jugador ni de observador", () => {
    const { snapshots } = adaptSteamLiveLeagueGames(HOSTILE, AT);
    expect(snapshots[0]?.observers?.length).toBeGreaterThan(0);
    expect(JSON.stringify(snapshots)).not.toContain(NAME);
  });

  test("las entidades emitidas, serializadas, no contienen ningún account_id", () => {
    const serialized = JSON.stringify(adaptSteamLiveLeagueGames(HOSTILE, AT));
    expect(serialized).toContain("participants");
    for (const value of ["987654321", "4999999991", "987654322", "987654323"]) expect(serialized).not.toContain(value);
  });
});

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return path.endsWith(".ts") && !path.endsWith(".test.ts") ? [path] : [];
  });
}

describe("higiene de los adaptadores", () => {
  const files = sources(import.meta.dir);

  test("sin red, registro, reloj, entorno ni archivos", () => {
    expect(files.length).toBeGreaterThan(8);
    const banned = [/\bfetch\s*\(/, /\bWebSocket\b/, /\bconsole\./, /process\./, /Bun\./, /Date\.now|new Date\(\)/, /Math\.random/, /node:/];
    for (const path of files) {
      const text = readFileSync(path, "utf8");
      for (const pattern of banned) expect({ path, pattern: String(pattern), hit: pattern.test(text) }).toMatchObject({ hit: false });
    }
  });

  test("sólo importan el propio módulo, contratos y fixtures", () => {
    for (const path of files) {
      for (const match of readFileSync(path, "utf8").matchAll(/from "([^"]+)";/g)) {
        expect(match[1]).toMatch(/^(\.\/|(\.\.\/)+(contracts|fixtures)$)/);
      }
    }
  });

  test("toda URL de los crudos usa el dominio reservado .invalid", () => {
    for (const path of files) {
      for (const match of readFileSync(path, "utf8").matchAll(/https?:\/\/[^\s"'`]+/g)) {
        expect((match[0].split("/")[2] ?? "").endsWith(".invalid")).toBe(true);
      }
    }
  });
});

// El account_id viaja en memoria dentro de LiveSnapshot (decisión del propietario, 2026-11-30), envuelto en AccountId
// (ver account-id.test.ts). Además el uso comercial público sigue bloqueado hasta aclarar los permisos de los
// proveedores. La frontera pública se construye con la API (R06-E): mientras no exista, nada fuera de
// apps/engine/src/esports puede importar adaptadores, descubrimiento ni resolver. Quien añada el primer consumidor
// tiene que decidir aquí qué pasa con esos identificadores y con los permisos.
describe("barrera de salida pendiente", () => {
  test("no existe ningún alias de rutas que esquive la prueba de importaciones relativas", () => {
    const config = readFileSync(resolve(import.meta.dir, "../../../tsconfig.json"), "utf8");
    expect(config).not.toMatch(/"(paths|baseUrl|rootDirs)"/);
    const root = resolve(import.meta.dir, "../..");
    const bare = sources(root)
      .filter((path) => !path.startsWith(resolve(import.meta.dir, "..")))
      .filter((path) => /(?:\bfrom|\bimport\s*\(?|\brequire\s*\()\s*["'](?!\.)[^"']*esports[^"']*["']/.test(readFileSync(path, "utf8")));
    expect(bare).toEqual([]);
  });

  test("ningún módulo del motor fuera de esports los importa", () => {
    const root = resolve(import.meta.dir, "../..");
    const esports = resolve(import.meta.dir, "..");
    const files = sources(root).filter((path) => !path.startsWith(esports));
    expect(files.length).toBeGreaterThan(50);
    const consumers = files.filter((path) =>
      [...readFileSync(path, "utf8").matchAll(/(?:\bfrom|\bimport\s*\(?|\brequire\s*\()\s*["'](\.[^"']*)["']/g)].some(
        (match) => `${resolve(dirname(path), match[1] ?? "")}${sep}`.startsWith(`${esports}${sep}`),
      ),
    );
    // R06-E allows exactly the process bootstrap to start the background collector. No request route,
    // scorer, or other engine module may gain access to esports data.
    expect(consumers.map((path) => path.replaceAll("\\", "/")).sort()).toEqual([
      resolve(root, "bootstrap.ts").replaceAll("\\", "/"),
    ]);
  });
});
