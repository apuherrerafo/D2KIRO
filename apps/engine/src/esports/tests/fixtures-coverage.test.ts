import { describe, expect, test } from "bun:test";
import type { FixtureId } from "../fixtures";
import {
  BROADCAST_NO_EMBED,
  DRAFT_PARTIAL,
  FIXTURE_CATALOG,
  LINK_AMBIGUOUS_TWO_CANDIDATES,
  LINK_VARIANTS,
  POLL_AFTER_DISAPPEARANCE,
  POLL_BEFORE_DISAPPEARANCE,
  RAW_DUPLICATE_ABILITIES_JSON,
  RAW_LARGE_IDS_JSON,
  SERIES_BO3,
  SERIES_BO3_GAMES,
  SERIES_NO_TEAMS,
  SNAPSHOT_EVOLUTION_EARLY,
  SNAPSHOT_EVOLUTION_LATE,
  SNAPSHOT_FULL_SCOREBOARD,
  SNAPSHOT_NO_SCOREBOARD,
  SNAPSHOT_ONE_PLAYER_PER_SIDE,
  SNAPSHOT_TEAMS_UNKNOWN,
  SNAPSHOT_TEN_HEROES_NO_SCOREBOARD,
  SNAPSHOT_WITH_OBSERVERS,
} from "../fixtures";

const EXPECTED_IDS: readonly FixtureId[] = [
  "F01", "F02", "F03", "F04", "F05", "F06", "F07", "F08",
  "F09", "F10", "F11", "F12", "F13", "F14", "F15", "F16",
];

describe("catálogo de fixtures F01-F16", () => {
  test("contiene exactamente los 16 escenarios, sin repetidos y con valor definido", () => {
    expect(FIXTURE_CATALOG.map((entry) => entry.id)).toEqual([...EXPECTED_IDS]);
    for (const entry of FIXTURE_CATALOG) {
      expect(entry.value).toBeDefined();
      expect(entry.description.length).toBeGreaterThan(0);
    }
  });
});

describe("contenido de cada escenario", () => {
  test("F01: serie BO3, tres mapas, marcador 1-0, estados finished/running/not_started", () => {
    expect(SERIES_BO3.bestOf).toBe(3);
    expect(SERIES_BO3.results?.map((result) => result.wins)).toEqual([1, 0]);
    expect(SERIES_BO3_GAMES).toHaveLength(3);
    expect(SERIES_BO3_GAMES.map((game) => game.status)).toEqual(["finished", "running", "not_started"]);
  });

  test("F02: scoreboard completo con cinco jugadores por lado", () => {
    const stats = SNAPSHOT_FULL_SCOREBOARD.playerStats ?? [];
    expect(stats.filter((player) => player.side === "radiant")).toHaveLength(5);
    expect(stats.filter((player) => player.side === "dire")).toHaveLength(5);
    expect(SNAPSHOT_FULL_SCOREBOARD.score).toBeDefined();
    expect(SNAPSHOT_FULL_SCOREBOARD.gameTimeSeconds).toBeDefined();
  });

  test("F03: sin scoreboard no hay reloj, marcador, estadísticas ni net worth", () => {
    expect(SNAPSHOT_NO_SCOREBOARD.gameTimeSeconds).toBeUndefined();
    expect(SNAPSHOT_NO_SCOREBOARD.score).toBeUndefined();
    expect(SNAPSHOT_NO_SCOREBOARD.playerStats).toBeUndefined();
    expect(SNAPSHOT_NO_SCOREBOARD.netWorth).toBeUndefined();
    expect(SNAPSHOT_NO_SCOREBOARD.draft?.scoreboard).toBeUndefined();
  });

  test("F04: draft parcial con picks y bans", () => {
    expect(DRAFT_PARTIAL.availability.status).toBe("partial");
    expect(DRAFT_PARTIAL.scoreboard?.picks?.radiant).toHaveLength(2);
    expect(DRAFT_PARTIAL.scoreboard?.picks?.dire).toHaveLength(1);
    expect(DRAFT_PARTIAL.scoreboard?.bans?.radiant).toHaveLength(2);
    expect(DRAFT_PARTIAL.scoreboard?.bans?.dire).toHaveLength(1);
  });

  test("F05: diez héroes en players sin scoreboard", () => {
    expect(SNAPSHOT_TEN_HEROES_NO_SCOREBOARD.draft?.playerHeroes).toHaveLength(10);
    expect(SNAPSHOT_TEN_HEROES_NO_SCOREBOARD.draft?.scoreboard).toBeUndefined();
    expect(SNAPSHOT_TEN_HEROES_NO_SCOREBOARD.playerStats).toBeUndefined();
  });

  test("F06 y F07: texto crudo no vacío", () => {
    expect(RAW_LARGE_IDS_JSON.length).toBeGreaterThan(0);
    expect(RAW_DUPLICATE_ABILITIES_JSON.length).toBeGreaterThan(0);
  });

  test("F08: equipos sin nombre ni identidad", () => {
    const teams = SNAPSHOT_TEAMS_UNKNOWN.teams;
    expect(teams?.radiant?.name).toBeUndefined();
    expect(teams?.radiant?.externalId).toBeUndefined();
    expect(teams?.dire?.name).toBeUndefined();
    expect(teams?.dire?.externalId).toBeUndefined();
  });

  test("F09: observadores mezclados con participantes", () => {
    expect(SNAPSHOT_WITH_OBSERVERS.participants).toHaveLength(10);
    expect(SNAPSHOT_WITH_OBSERVERS.observers?.length).toBeGreaterThan(0);
  });

  test("F10: un jugador por lado", () => {
    expect(SNAPSHOT_ONE_PLAYER_PER_SIDE.participants).toHaveLength(2);
    expect(SNAPSHOT_ONE_PLAYER_PER_SIDE.playerStats).toHaveLength(2);
    expect(SNAPSHOT_ONE_PLAYER_PER_SIDE.availability.status).toBe("partial");
  });

  test("F11: mismo mapa Steam, reloj, marcador y net worth evolucionan", () => {
    expect(SNAPSHOT_EVOLUTION_LATE.steamMatchId).toBe(SNAPSHOT_EVOLUTION_EARLY.steamMatchId);
    expect(SNAPSHOT_EVOLUTION_LATE.acquiredAt > SNAPSHOT_EVOLUTION_EARLY.acquiredAt).toBe(true);
    expect(SNAPSHOT_EVOLUTION_LATE.gameTimeSeconds ?? 0).toBeGreaterThan(SNAPSHOT_EVOLUTION_EARLY.gameTimeSeconds ?? 0);
    expect(SNAPSHOT_EVOLUTION_LATE.score?.radiant ?? 0).toBeGreaterThan(SNAPSHOT_EVOLUTION_EARLY.score?.radiant ?? 0);
    expect(SNAPSHOT_EVOLUTION_LATE.netWorth?.radiant ?? 0).toBeGreaterThan(SNAPSHOT_EVOLUTION_EARLY.netWorth?.radiant ?? 0);
    expect(SNAPSHOT_EVOLUTION_LATE.netWorth?.dire ?? 0).toBeGreaterThan(SNAPSHOT_EVOLUTION_EARLY.netWorth?.dire ?? 0);
  });

  test("F12: una partida está en la primera respuesta y no en la segunda", () => {
    const before = POLL_BEFORE_DISAPPEARANCE.games.map((game) => game.steamMatchId);
    const after = POLL_AFTER_DISAPPEARANCE.games.map((game) => game.steamMatchId);
    const vanished = before.filter((id) => !after.includes(id));
    expect(vanished).toHaveLength(1);
    expect(after).toHaveLength(1);
  });

  test("F13: serie sin equipos confirmados", () => {
    expect(SERIES_NO_TEAMS.teams).toBeUndefined();
    expect("teams" in SERIES_NO_TEAMS).toBe(false);
    expect(SERIES_NO_TEAMS.results).toBeUndefined();
  });

  test("F14: variantes de asociación (confirmada, inferida, ambigua con dos candidatos, no encontrada)", () => {
    expect(LINK_AMBIGUOUS_TWO_CANDIDATES.candidates).toHaveLength(2);
    expect(LINK_VARIANTS.map((link) => link.status)).toEqual(["matched", "matched", "matched", "ambiguous", "ambiguous", "unmatched", "unmatched"]);
    expect(FIXTURE_CATALOG.find((entry) => entry.id === "F14")?.value).toBe(LINK_VARIANTS);
  });

  test("F16: transmisión sin URL de embed", () => {
    expect(BROADCAST_NO_EMBED.url.length).toBeGreaterThan(0);
    expect(BROADCAST_NO_EMBED.embedUrl).toBeUndefined();
    expect("embedUrl" in BROADCAST_NO_EMBED).toBe(false);
  });
});
