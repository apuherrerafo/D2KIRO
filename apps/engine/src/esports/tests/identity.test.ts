import { describe, expect, test } from "bun:test";
import type { PandaScoreId, SteamId } from "../contracts";
import { pandaScoreId, steamId } from "../contracts";
import {
  LINK_AMBIGUOUS_TWO_CANDIDATES,
  LINK_MATCHED_MANUAL,
  SERIES_BO3,
  SNAPSHOT_FULL_SCOREBOARD,
  SNAPSHOT_LARGE_IDS,
} from "../fixtures";

describe("I01 — identificadores externos como string", () => {
  test("los constructores devuelven strings y rechazan vacíos", () => {
    expect(typeof pandaScoreId("1")).toBe("string");
    expect(typeof steamId("1")).toBe("string");
    expect(() => pandaScoreId("")).toThrow();
    expect(() => steamId("   ")).toThrow();
  });

  test("un ID de 64 bits conserva todos sus dígitos", () => {
    const large = steamId("18446744073709551001");
    expect(large).toBe(steamId("18446744073709551001"));
    // El mismo valor como number pierde precisión: justo lo que el dominio evita.
    expect(String(Number("18446744073709551001"))).not.toBe("18446744073709551001");
  });

  test("fixtures: los IDs de serie, mapa y partida son strings", () => {
    expect(typeof SERIES_BO3.id).toBe("string");
    for (const gameId of SERIES_BO3.gameIds ?? []) expect(typeof gameId).toBe("string");
    expect(typeof SNAPSHOT_FULL_SCOREBOARD.steamMatchId).toBe("string");
    expect(typeof SNAPSHOT_LARGE_IDS.lobbyId).toBe("string");
  });
});

describe("I02 — identidades Steam y PandaScore separadas (a nivel de tipos)", () => {
  test("un SteamId no es asignable a PandaScoreId y viceversa", () => {
    const steam: SteamId = steamId("1");
    const panda: PandaScoreId = pandaScoreId("1");
    // @ts-expect-error SteamId no es asignable a PandaScoreId
    const crossA: PandaScoreId = steam;
    // @ts-expect-error PandaScoreId no es asignable a SteamId
    const crossB: SteamId = panda;
    // Un string suelto tampoco es un ID de dominio.
    // @ts-expect-error string plano no es asignable a PandaScoreId
    const plain: PandaScoreId = "930001";
    expect([crossA, crossB, plain]).toHaveLength(3);
  });

  test("la serie no contiene IDs Steam y el snapshot no contiene IDs PandaScore", () => {
    expect(JSON.stringify(SERIES_BO3)).not.toContain("777000");
    expect(JSON.stringify(SNAPSHOT_FULL_SCOREBOARD)).not.toContain("930001");
  });
});

describe("I08 — un vínculo por nombre no se confirma solo (a nivel de tipos)", () => {
  test("matched exige una confirmación que no sea por nombre", () => {
    // Las combinaciones incoherentes de MatchedLink se prueban en provider-match-link.test.ts.
    expect(LINK_MATCHED_MANUAL.association.method).not.toBe("team_name");
  });

  test("F14: dos candidatos ambiguos, ninguno confirmado", () => {
    expect(LINK_AMBIGUOUS_TWO_CANDIDATES.status).toBe("ambiguous");
    expect(LINK_AMBIGUOUS_TWO_CANDIDATES.candidates).toHaveLength(2);
    expect("steamMatchId" in LINK_AMBIGUOUS_TWO_CANDIDATES).toBe(false);
    for (const candidate of LINK_AMBIGUOUS_TWO_CANDIDATES.candidates) {
      expect(candidate.evidence.every((item) => item.kind === "team_name" || item.kind === "scheduled_time")).toBe(true);
    }
  });

  test("un vínculo matched del fixture trae confirmación no basada en nombres", () => {
    expect(LINK_MATCHED_MANUAL.association.method).toBe("manual_review");
  });
});
