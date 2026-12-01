import { describe, expect, test } from "bun:test";
import type { Game, LiveSnapshot, Series } from "../contracts";
import { AccountId, heroId, steamId } from "../contracts";
import {
  OBSERVERS_SYNTHETIC,
  PLAYER_STATS_ABSENT,
  PLAYER_STATS_EXPLICIT_ZERO,
  POLL_AFTER_DISAPPEARANCE,
  POLL_BEFORE_DISAPPEARANCE,
  SERIES_BO3,
  SERIES_BO3_GAMES,
  SERIES_NO_TEAMS,
  SNAPSHOT_FULL_SCOREBOARD,
  SNAPSHOT_NO_SCOREBOARD,
  SNAPSHOT_ONE_PLAYER_PER_SIDE,
  SNAPSHOT_TEAMS_UNKNOWN,
  SNAPSHOT_TEN_HEROES_NO_SCOREBOARD,
  SNAPSHOT_WITH_OBSERVERS,
  VANISHED_GAME_AVAILABILITY,
  VANISHED_STEAM_MATCH_ID,
} from "../fixtures";

const ALL_SNAPSHOTS: readonly LiveSnapshot[] = [
  SNAPSHOT_FULL_SCOREBOARD,
  SNAPSHOT_NO_SCOREBOARD,
  SNAPSHOT_TEN_HEROES_NO_SCOREBOARD,
  SNAPSHOT_TEAMS_UNKNOWN,
  SNAPSHOT_WITH_OBSERVERS,
  SNAPSHOT_ONE_PLAYER_PER_SIDE,
];

describe("I03 — serie y mapa son entidades distintas", () => {
  test("una serie referencia mapas por ID; los mapas referencian a su serie", () => {
    const series: Series = SERIES_BO3;
    const games: readonly Game[] = SERIES_BO3_GAMES;
    expect(series.gameIds).toHaveLength(3);
    expect(games.map((game) => game.id)).toEqual([...(series.gameIds ?? [])]);
    for (const game of games) expect(game.seriesId).toBe(series.id);
  });

  test("la serie no tiene número de mapa y el mapa no tiene best-of ni marcador de serie", () => {
    expect("mapNumber" in SERIES_BO3).toBe(false);
    for (const game of SERIES_BO3_GAMES) {
      expect("bestOf" in game).toBe(false);
      expect("results" in game).toBe(false);
    }
  });

  test("el estado del mapa no se confunde con el de la serie", () => {
    expect(SERIES_BO3.status).toBe("running");
    expect(SERIES_BO3_GAMES.map((game) => game.status)).toEqual(["finished", "running", "not_started"]);
  });

  test("el número de mapa sólo existe cuando se confirma, no se deriva del marcador 1-0", () => {
    const wins = (SERIES_BO3.results ?? []).reduce((total, result) => total + result.wins, 0);
    expect(wins).toBe(1);
    // Un marcador 1-0 no fija por sí solo qué número de mapa está en juego: el contrato admite mapas sin número.
    const unconfirmed: Game = { id: SERIES_BO3_GAMES[1]?.id ?? SERIES_BO3.id, status: "running" };
    expect(unconfirmed.mapNumber).toBeUndefined();
  });
});

describe("I04 — scoreboard opcional", () => {
  test("snapshots sin scoreboard son válidos y no traen datos derivados de él", () => {
    for (const snapshot of [SNAPSHOT_NO_SCOREBOARD, SNAPSHOT_TEN_HEROES_NO_SCOREBOARD]) {
      expect(snapshot.gameTimeSeconds).toBeUndefined();
      expect(snapshot.score).toBeUndefined();
      expect(snapshot.playerStats).toBeUndefined();
      expect(snapshot.netWorth).toBeUndefined();
      expect(snapshot.towerStateMask).toBeUndefined();
      expect(snapshot.roshanRespawnTimerSeconds).toBeUndefined();
      expect(snapshot.availability.status).toBe("partial");
    }
  });
});

describe("I05 — ausencia no es cero", () => {
  test("F15: estadísticas ausentes no tienen las claves; las de cero las tienen con valor 0", () => {
    expect(PLAYER_STATS_ABSENT.kills).toBeUndefined();
    expect("kills" in PLAYER_STATS_ABSENT).toBe(false);
    expect(PLAYER_STATS_ABSENT.netWorth).toBeUndefined();
    expect(PLAYER_STATS_ABSENT.items).toBeUndefined();

    expect(PLAYER_STATS_EXPLICIT_ZERO.kills).toBe(0);
    expect(PLAYER_STATS_EXPLICIT_ZERO.netWorth).toBe(0);
    expect("kills" in PLAYER_STATS_EXPLICIT_ZERO).toBe(true);
    expect(PLAYER_STATS_EXPLICIT_ZERO.items).toEqual([null, null, null, null, null, null]);
  });

  test("ausente y cero son distinguibles", () => {
    expect(PLAYER_STATS_ABSENT.kills === PLAYER_STATS_EXPLICIT_ZERO.kills).toBe(false);
    expect(PLAYER_STATS_ABSENT.kills ?? -1).toBe(-1);
    expect(PLAYER_STATS_EXPLICIT_ZERO.kills ?? -1).toBe(0);
  });

  test("sin scoreboard no se inventa net worth agregado ni marcador cero", () => {
    expect(SNAPSHOT_NO_SCOREBOARD.netWorth).toBeUndefined();
    expect(SNAPSHOT_NO_SCOREBOARD.score).toBeUndefined();
  });

  test("el net worth agregado coincide con la suma de los cinco jugadores del lado", () => {
    const stats = SNAPSHOT_FULL_SCOREBOARD.playerStats ?? [];
    for (const side of ["radiant", "dire"] as const) {
      const players = stats.filter((player) => player.side === side);
      expect(players).toHaveLength(5);
      const sum = players.reduce((total, player) => total + (player.netWorth ?? 0), 0);
      expect(SNAPSHOT_FULL_SCOREBOARD.netWorth?.[side]).toBe(sum);
    }
  });
});

type ObserverCheckInput = Pick<LiveSnapshot, "observers" | "playerStats" | "draft">;
// Devuelve una descripción por cada observador que aparece en estadísticas o en asignaciones de héroe.
function observerLeaks(snapshot: ObserverCheckInput): string[] {
  // Un observador sin accountId no puede verificarse por ID: se ignora, igual que un participante sin accountId.
  const observerIds = new Set<string>();
  for (const observer of snapshot.observers ?? []) {
    if (observer.accountId !== undefined) observerIds.add(observer.accountId.reveal());
  }
  const leaks: string[] = [];
  for (const stats of snapshot.playerStats ?? []) {
    if (stats.accountId !== undefined && observerIds.has(stats.accountId.reveal())) leaks.push(`playerStats:${stats.accountId.reveal()}`);
  }
  for (const assignment of snapshot.draft?.playerHeroes ?? []) {
    if (assignment.accountId !== undefined && observerIds.has(assignment.accountId.reveal())) leaks.push(`playerHeroes:${assignment.accountId.reveal()}`);
  }
  return leaks;
}

describe("I06 — observadores no son participantes", () => {
  test("un participante sin accountId no se confunde con un observador sin accountId", () => {
    const leaks = observerLeaks({
      observers: [{ name: "synthetic observer without account" }],
      playerStats: [{ side: "radiant" }],
      draft: { availability: { status: "partial" }, playerHeroes: [{ side: "dire", heroId: heroId(1) }] },
    });
    expect(leaks).toEqual([]);
  });

  test("F09: participantes con lado y observadores sin lado, en listas separadas", () => {
    const participants = SNAPSHOT_WITH_OBSERVERS.participants ?? [];
    expect(participants).toHaveLength(10);
    for (const participant of participants) expect(["radiant", "dire"]).toContain(participant.side);
    expect(OBSERVERS_SYNTHETIC.length).toBeGreaterThan(0);
    for (const observer of SNAPSHOT_WITH_OBSERVERS.observers ?? []) expect("side" in observer).toBe(false);
  });

  test("un accountId de observador introducido en playerStats se detecta", () => {
    const observer = { accountId: AccountId.from("7770009001") };
    const leaks = observerLeaks({ observers: [observer], playerStats: [{ side: "radiant", accountId: observer.accountId }] });
    expect(leaks).toEqual(["playerStats:7770009001"]);
  });

  test("un accountId de observador introducido en draft.playerHeroes se detecta", () => {
    const observer = { accountId: AccountId.from("7770009002") };
    const leaks = observerLeaks({
      observers: [observer],
      draft: { availability: { status: "partial" }, playerHeroes: [{ side: "dire", accountId: observer.accountId, heroId: heroId(2) }] },
    });
    expect(leaks).toEqual(["playerHeroes:7770009002"]);
  });

  test("ningún observador aparece en estadísticas ni en asignaciones de héroe (fixtures reales)", () => {
    // Un observador sin accountId no puede verificarse por ID: se ignora, igual que un participante sin accountId.
    expect(observerLeaks(SNAPSHOT_WITH_OBSERVERS)).toEqual([]);
    for (const snapshot of ALL_SNAPSHOTS) {
      expect(observerLeaks({ observers: SNAPSHOT_WITH_OBSERVERS.observers, playerStats: snapshot.playerStats, draft: snapshot.draft })).toEqual([]);
    }
  });
});

describe("I07 — hero_id 0 no es un héroe", () => {
  test("ningún fixture contiene heroId 0 ni picks/bans 0", () => {
    for (const snapshot of ALL_SNAPSHOTS) {
      for (const assignment of snapshot.draft?.playerHeroes ?? []) expect(assignment.heroId).toBeGreaterThan(0);
      for (const stats of snapshot.playerStats ?? []) {
        if (stats.heroId !== undefined) expect(stats.heroId).toBeGreaterThan(0);
      }
      const scoreboard = snapshot.draft?.scoreboard;
      for (const list of [scoreboard?.picks?.radiant, scoreboard?.picks?.dire, scoreboard?.bans?.radiant, scoreboard?.bans?.dire]) {
        for (const hero of list ?? []) expect(hero).toBeGreaterThan(0);
      }
    }
  });

  test("F03: jugadores sin héroe seleccionado no tienen asignación (no heroId 0)", () => {
    const assigned = SNAPSHOT_NO_SCOREBOARD.draft?.playerHeroes ?? [];
    expect(assigned.length).toBeLessThan((SNAPSHOT_NO_SCOREBOARD.participants ?? []).length);
  });

  test("picks del scoreboard y héroes de players son campos distintos del draft", () => {
    expect(SNAPSHOT_FULL_SCOREBOARD.draft?.scoreboard?.picks).toBeDefined();
    expect(SNAPSHOT_FULL_SCOREBOARD.draft?.playerHeroes).toBeDefined();
    expect(SNAPSHOT_TEN_HEROES_NO_SCOREBOARD.draft?.scoreboard).toBeUndefined();
    expect(SNAPSHOT_TEN_HEROES_NO_SCOREBOARD.draft?.playerHeroes).toHaveLength(10);
  });
});

describe("I09 — el retraso declarado no mide sincronización con el video", () => {
  test("el campo se llama declaredStreamDelaySeconds y no existe ningún campo de sincronización", () => {
    for (const snapshot of ALL_SNAPSHOTS) {
      expect("streamDelaySeconds" in snapshot).toBe(false);
      expect("videoSyncOffsetSeconds" in snapshot).toBe(false);
      expect("effectiveLatencySeconds" in snapshot).toBe(false);
    }
    expect(SNAPSHOT_FULL_SCOREBOARD.declaredStreamDelaySeconds).toBe(120);
  });
});

describe("I10 — desaparecer no implica terminar", () => {
  test("F12: la partida ausente pasa a datos obsoletos, no a finished", () => {
    const after = POLL_AFTER_DISAPPEARANCE.games.map((game) => game.steamMatchId);
    expect(after).not.toContain(VANISHED_STEAM_MATCH_ID);
    expect(POLL_BEFORE_DISAPPEARANCE.games.map((game) => game.steamMatchId)).toContain(VANISHED_STEAM_MATCH_ID);
    expect(VANISHED_GAME_AVAILABILITY.status).toBe("stale");
    expect(VANISHED_GAME_AVAILABILITY.lastObservedAt).toBe(POLL_BEFORE_DISAPPEARANCE.acquiredAt);
  });

  test("el contrato de LiveSnapshot no tiene un estado de finalización", () => {
    for (const snapshot of POLL_BEFORE_DISAPPEARANCE.games) {
      expect("finished" in snapshot).toBe(false);
      expect("status" in snapshot).toBe(false);
    }
  });
});

describe("I13 — datos incompletos sin inventarlos", () => {
  test("F13: serie sin equipos confirmados no inventa equipos ni resultado", () => {
    expect(SERIES_NO_TEAMS.teams).toBeUndefined();
    expect(SERIES_NO_TEAMS.results).toBeUndefined();
    expect(SERIES_NO_TEAMS.gameIds).toBeUndefined();
    expect(SERIES_NO_TEAMS.bestOf).toBeUndefined();
  });

  test("F08: equipo sin nombre no recibe un nombre o ID inventado", () => {
    const radiant = SNAPSHOT_TEAMS_UNKNOWN.teams?.radiant;
    expect(radiant).toEqual({ provider: "steam" });
  });

  test("F10: menos de cinco jugadores se refleja en la disponibilidad, sin rellenar", () => {
    expect(SNAPSHOT_ONE_PLAYER_PER_SIDE.playerStats).toHaveLength(2);
    expect(SNAPSHOT_ONE_PLAYER_PER_SIDE.availability.status).toBe("partial");
  });

  test("DataAvailability distingue los cinco estados", () => {
    const statuses = ["available", "partial", "absent", "stale", "unknown"] as const;
    expect(new Set(statuses).size).toBe(5);
    expect(SNAPSHOT_FULL_SCOREBOARD.availability.status).toBe("available");
    expect(SNAPSHOT_NO_SCOREBOARD.availability.status).toBe("partial");
    expect(VANISHED_GAME_AVAILABILITY.status).toBe("stale");
  });
});
