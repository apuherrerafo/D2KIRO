import { describe, expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { format, inspect } from "node:util";
import { AccountId, utcTimestamp } from "../contracts";
import { envelope, game } from "./raw/steam";
import { adaptSteamLiveLeagueGames } from "./steam-live";

const ACCOUNT = "987654321";
const AT = utcTimestamp("2030-01-02T12:20:00Z");

// La entidad real que sale del adaptador, con la misma cuenta en sus cuatro apariciones posibles.
const { snapshots } = adaptSteamLiveLeagueGames(
  envelope(
    game(1, {
      players: [
        { account_id: Number(ACCOUNT), team: 0, hero_id: 3 },
        { account_id: Number(ACCOUNT), team: 4 },
      ],
      scoreboard: { radiant: { players: [{ account_id: Number(ACCOUNT), hero_id: 0 }] } },
    }),
  ),
  AT,
);
const snapshot = snapshots[0]!;
const account = snapshot.participants![0]!.accountId!;

describe("account_id: utilizable en memoria", () => {
  test("las cuatro apariciones conservan la cuenta y se pueden comparar", () => {
    const found = [
      snapshot.participants![0]!.accountId,
      snapshot.observers![0]!.accountId,
      snapshot.draft!.playerHeroes![0]!.accountId,
      snapshot.playerStats![0]!.accountId,
    ];
    for (const entry of found) {
      expect(entry).toBeInstanceOf(AccountId);
      expect(entry!.reveal()).toBe(ACCOUNT);
      expect(entry!.equals(AccountId.from(ACCOUNT))).toBe(true);
      expect(entry!.equals(AccountId.from("987654320"))).toBe(false);
    }
  });

  test("copiar la entidad con spread conserva la cuenta", () => {
    expect({ ...snapshot.participants![0]! }.accountId!.equals(account)).toBe(true);
  });

  test("sólo admite identificadores numéricos positivos y el error no cita el valor", () => {
    for (const value of ["", "0", "-1", "1.5", "01", "abc987654321"]) {
      expect(() => AccountId.from(value)).toThrow("AccountId: se esperaba un identificador numérico positivo");
    }
  });
});

describe("account_id: no sale por accidente", () => {
  const holder = { snapshot, account, list: [account] };

  test.each([
    ["serialización JSON", () => JSON.stringify(holder)],
    ["plantilla", () => `${account}`],
    ["concatenación", () => "" + account],
    ["String()", () => String(account)],
    ["join", () => [account, account].join(",")],
    ["inspección de Node", () => inspect(holder, { depth: 10, showHidden: true })],
    ["inspección de Bun", () => Bun.inspect(holder)],
    ["formato de consola", () => format("%s %o %j", account, holder, holder)],
    ["enumeración", () => JSON.stringify([Object.keys(account), Object.entries(account), Object.getOwnPropertyNames(account)])],
    ["clon estructurado", () => Bun.inspect(structuredClone(holder))],
    ["mensaje de error", () => String(new Error(`fallo con ${account}`))],
  ] as const)("%s", (_, leak) => {
    expect(leak()).not.toContain(ACCOUNT);
  });

  test("al serializar, el campo desaparece y el resto se conserva", () => {
    const serialized = JSON.parse(JSON.stringify(snapshot));
    expect(serialized.participants).toEqual([{ side: "radiant" }]);
    expect(serialized.observers).toEqual([{}]);
  });

  test("persistencia: SQLite no puede guardar el valor", () => {
    const db = new Database(":memory:");
    db.run("CREATE TABLE t (v TEXT)");
    try {
      db.query("INSERT INTO t VALUES (?1)").run(account as never);
    } catch {
      // Rechazar la escritura también cumple.
    }
    expect(JSON.stringify(db.query("SELECT v FROM t").all())).not.toContain(ACCOUNT);
    db.close();
  });
});

describe("account_id: la salida deliberada está vigilada", () => {
  // Quien necesite el valor (por ejemplo el resolver de partidas) añade aquí su archivo y justifica por qué.
  const ALLOWED_REVEAL: readonly string[] = [];

  test("ningún módulo de esports llama a reveal()", () => {
    const root = resolve(import.meta.dir, "..");
    const callers = readdirSync(root, { recursive: true, encoding: "utf8" })
      .filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts") && !file.startsWith("tests"))
      .filter((file) => /\.reveal\s*\(/.test(readFileSync(join(root, file), "utf8")))
      .filter((file) => !ALLOWED_REVEAL.includes(file.replaceAll("\\", "/")));
    expect(callers).toEqual([]);
  });
});
