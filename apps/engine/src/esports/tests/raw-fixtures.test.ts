import { describe, expect, test } from "bun:test";
import { steamId } from "../contracts";
import {
  RAW_DUPLICATE_ABILITIES,
  RAW_DUPLICATE_ABILITIES_JSON,
  RAW_LARGE_IDS,
  RAW_LARGE_IDS_JSON,
  SNAPSHOT_LARGE_IDS,
} from "../fixtures";

// Estas pruebas demuestran propiedades de los fixtures de TEXTO CRUDO usando JSON.parse sólo como testigo de lo que
// un parser convencional destruye. No validan ni implementan parsing de proveedores.

describe("F06 — IDs de 64 bits como texto crudo", () => {
  test("el texto conserva los dígitos exactos de los IDs grandes", () => {
    expect(typeof RAW_LARGE_IDS_JSON).toBe("string");
    expect(RAW_LARGE_IDS_JSON).toContain(`"lobby_id":${RAW_LARGE_IDS.lobbyId}`);
    expect(RAW_LARGE_IDS_JSON).toContain(`"team_logo":${RAW_LARGE_IDS.radiantTeamLogo}`);
    expect(RAW_LARGE_IDS_JSON).toContain(`"team_logo":${RAW_LARGE_IDS.direTeamLogo}`);
  });

  test("los IDs superan Number.MAX_SAFE_INTEGER", () => {
    expect(BigInt(RAW_LARGE_IDS.lobbyId) > BigInt(Number.MAX_SAFE_INTEGER)).toBe(true);
    expect(BigInt(RAW_LARGE_IDS.radiantTeamLogo) > BigInt(Number.MAX_SAFE_INTEGER)).toBe(true);
    expect(BigInt(RAW_LARGE_IDS.direTeamLogo) > BigInt(Number.MAX_SAFE_INTEGER)).toBe(true);
  });

  test("un parser convencional los redondea: por eso el fixture no se pre-parsea", () => {
    const parsed = JSON.parse(RAW_LARGE_IDS_JSON) as { result: { games: { lobby_id: number }[] } };
    const lobby = parsed.result.games[0]?.lobby_id;
    expect(lobby).toBeDefined();
    expect(String(lobby)).not.toBe(RAW_LARGE_IDS.lobbyId);
  });

  test("el snapshot normalizado conserva los mismos IDs como string", () => {
    expect(SNAPSHOT_LARGE_IDS.lobbyId).toBe(steamId(RAW_LARGE_IDS.lobbyId));
    expect(SNAPSHOT_LARGE_IDS.teams?.radiant?.logoId).toBe(RAW_LARGE_IDS.radiantTeamLogo);
    expect(SNAPSHOT_LARGE_IDS.teams?.dire?.logoId).toBe(RAW_LARGE_IDS.direTeamLogo);
  });
});

describe("F07 — claves abilities duplicadas como texto crudo", () => {
  test("el texto contiene dos claves abilities en el mismo objeto de equipo", () => {
    const radiantStart = RAW_DUPLICATE_ABILITIES_JSON.indexOf(`"radiant":{`);
    const direStart = RAW_DUPLICATE_ABILITIES_JSON.indexOf(`"dire":{`);
    expect(radiantStart).toBeGreaterThan(-1);
    expect(direStart).toBeGreaterThan(radiantStart);
    const radiantObject = RAW_DUPLICATE_ABILITIES_JSON.slice(radiantStart, direStart);
    expect(radiantObject.split(`"abilities":`)).toHaveLength(3);
    expect(radiantObject).toContain(`"ability_id":${RAW_DUPLICATE_ABILITIES.firstAbilityId}`);
    expect(radiantObject).toContain(`"ability_id":${RAW_DUPLICATE_ABILITIES.secondAbilityId}`);
  });

  test("un parser convencional descarta la primera clave: por eso el fixture no se pre-parsea", () => {
    const parsed = JSON.parse(RAW_DUPLICATE_ABILITIES_JSON) as {
      result: { games: { scoreboard: { radiant: { abilities: { ability_id: number }[] } } }[] };
    };
    const abilities = parsed.result.games[0]?.scoreboard.radiant.abilities ?? [];
    expect(abilities.map((ability) => ability.ability_id)).toEqual([RAW_DUPLICATE_ABILITIES.secondAbilityId]);
  });
});
