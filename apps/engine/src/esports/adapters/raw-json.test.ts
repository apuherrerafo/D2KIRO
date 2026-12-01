import { describe, expect, test } from "bun:test";
import { RAW_LARGE_IDS, RAW_LARGE_IDS_JSON } from "../fixtures";
import { parseRawJson } from "./raw-json";

function parsed(text: string): unknown {
  const result = parseRawJson(text);
  if (!result.ok) throw new Error("se esperaba JSON válido");
  return result.value;
}

describe("lectura de enteros de 64 bits", () => {
  test("F06: lobby_id y team_logo salen del texto con todos sus dígitos", () => {
    const value = parsed(RAW_LARGE_IDS_JSON) as {
      result: { games: { lobby_id: unknown; radiant_team: { team_logo: unknown }; dire_team: { team_logo: unknown } }[] };
    };
    const game = value.result.games[0];
    expect(game?.lobby_id).toBe(RAW_LARGE_IDS.lobbyId);
    expect(game?.radiant_team.team_logo).toBe(RAW_LARGE_IDS.radiantTeamLogo);
    expect(game?.dire_team.team_logo).toBe(RAW_LARGE_IDS.direTeamLogo);
  });

  test("los enteros seguros, decimales y exponentes siguen siendo number", () => {
    expect(parsed(`{"a":9007199254740991,"b":-3,"c":300.5,"d":1e30,"e":0,"f":18446744073709551001.5}`)).toEqual({
      a: 9007199254740991,
      b: -3,
      c: 300.5,
      d: 1e30,
      e: 0,
      f: 18446744073709552000,
    });
  });

  test("también en arrays, negativos y con espacios", () => {
    expect(parsed(`[ 9007199254740993 , -9007199254740993,\n{"x" :\t18446744073709551001 } ]`)).toEqual([
      "9007199254740993",
      "-9007199254740993",
      { x: "18446744073709551001" },
    ]);
  });

  test("no toca dígitos dentro de strings, ni siquiera tras comillas o barras escapadas", () => {
    const text = JSON.stringify({ 'k"18446744073709551001': 'a\\" 18446744073709551001', b: "\\", c: "9007199254740993" });
    expect(parsed(text)).toEqual(JSON.parse(text));
  });

  test("texto inválido: no lanza ni reescribe nada para volverlo válido", () => {
    for (const text of ["", "{", "{12345678901234567890:1}", `{"a":1,12345678901234567890:2}`, "[01234567890123456789]"]) {
      expect(parseRawJson(text)).toEqual({ ok: false });
    }
  });
});
