import { describe, expect, test } from "bun:test";
import { adaptSteamLiveLeagueGames } from "../adapters";
import * as steamRaw from "../adapters/raw/steam";
import { utcTimestamp } from "../contracts";
import type { LiveSnapshot } from "../contracts";
import { continuationsOf, MEMORY_TTL_MS, rosterOf, rostersOf, teamKeyOf, teamWinsOf } from "./memory";
import type { Rosters } from "./memory";
import type { TrackedMatch } from "./memory";

type Fields = Record<string, unknown>;
const AT = utcTimestamp("2030-01-02T12:20:00Z");

type Player = ReturnType<typeof steamRaw.roster>[number];
const flipped = (players: Player[]) => players.map((player) => ({ ...player, team: player.team === 0 ? 1 : 0 }));

function steam(matchId: number, fields: Fields = {}, replaced = 0, hidden = 0, reshape: (players: Player[]) => Player[] = (players) => players): LiveSnapshot {
  // `replaced` jugadores distintos (sustituciones) y `hidden` cuentas ocultas (sin account_id).
  const players = reshape(steamRaw.roster(5)).map((player, index) => {
    if (index < replaced) return { ...player, account_id: 770000 + index };
    return index >= 10 - hidden ? { team: player.team, hero_id: player.hero_id } : player;
  });
  const result = adaptSteamLiveLeagueGames(
    steamRaw.envelope(steamRaw.game(matchId, { ...steamRaw.teams(), players, radiant_series_wins: 1, dire_series_wins: 0, ...fields })),
    AT,
  );
  return result.snapshots[0]!;
}

const previous = steam(1, { radiant_series_wins: 0 });
function tracked(extra: Partial<TrackedMatch> = {}): TrackedMatch {
  return {
    steamMatchId: "1" as never,
    leagueId: previous.leagueId!,
    teamKey: teamKeyOf(previous)!,
    rosters: rostersOf(previous)!,
    teamWins: teamWinsOf(previous),
    bestOf: 3,
    linkedSeriesId: "930001" as never,
    lastSeenMs: 0,
    ...extra,
  };
}
const found = (current: LiveSnapshot, entries: TrackedMatch[] = [tracked()], present: string[] = ["2"], nowMs = 0) => continuationsOf(current, entries, new Set(present), nowMs);

describe("continuidad: condiciones una por una", () => {
  test("el siguiente mapa (un mapa más) y el remake (mismo marcador) continúan", () => {
    expect(found(steam(2))).toEqual([{ seriesId: "930001", overlap: 10 }] as never);
    expect(found(steam(2, { radiant_series_wins: 0 }))).toHaveLength(1);
  });
  test("otra liga no continúa", () => expect(found(steam(2, { league_id: 9990009 }))).toEqual([]));
  test("otra pareja de equipos no continúa", () => {
    expect(found(steam(2, { radiant_team: { team_name: "Synthetic Gamma", team_id: 9 } }))).toEqual([]);
  });
  test("la pareja se reconoce sin importar el lado", () => {
    // Intercambio completo de lados: cada equipo cambia de bando CON sus jugadores.
    const swapped = steam(2, { radiant_team: { team_name: "Synthetic Beta", team_id: 2 }, dire_team: { team_name: "Synthetic Alpha", team_id: 1 } }, 0, 0, flipped);
    expect(found(swapped)).toHaveLength(1);
  });
  test("un plantel redistribuido entre los dos bandos no es el mismo plantel, aunque haya diez cuentas en común", () => {
    // Alpha conserva a 2 de los suyos y recibe a 3 de Beta (y viceversa): el conjunto de diez cuentas es idéntico.
    const reshuffled = steam(2, {}, 0, 0, (players) => players.map((player, index) => (index % 5 >= 2 ? { ...player, team: player.team === 0 ? 1 : 0 } : player)));
    expect(rosterOf(reshuffled)).toHaveLength(10);
    expect(found(reshuffled)).toEqual([]);
  });
  test("una misma cuenta en los dos equipos es un dato contradictorio: no hay continuidad", () => {
    const dup = steam(2, {}, 0, 0, (players) => players.map((player, index) => (index === 5 ? { ...player, account_id: players[0]!.account_id } : player)));
    expect(rostersOf(dup)).toBeUndefined();
    expect(found(dup)).toEqual([]);
  });
  test("el marcador sólo puede quedarse igual o avanzar un mapa", () => {
    expect(found(steam(2, { radiant_series_wins: 2 }))).toEqual([]);
    const ahead = { "synthetic alpha": 1, "synthetic beta": 0 };
    expect(found(steam(2), [tracked({ teamWins: ahead })])).toHaveLength(1);
    expect(found(steam(2), [tracked({ teamWins: { "synthetic alpha": 2, "synthetic beta": 0 } })])).toEqual([]);
  });
  test("sin marcador de serie en alguno de los dos no hay continuidad", () => {
    expect(found(steam(2, { series_type: 0 }))).toEqual([]);
    expect(found(steam(2), [tracked({ teamWins: undefined })])).toEqual([]);
  });
  test("el mismo total con otro equipo por delante no es continuidad (1-0 previo, 0-1 actual)", () => {
    const alphaAhead = { "synthetic alpha": 1, "synthetic beta": 0 };
    const betaAhead = steam(2, { radiant_series_wins: 0, dire_series_wins: 1 });
    expect(found(betaAhead, [tracked({ teamWins: alphaAhead })])).toEqual([]);
    // Con el mismo marcador por equipo, aunque los lados estén intercambiados, sí lo es.
    const swapped = steam(2, { radiant_team: { team_name: "Synthetic Beta", team_id: 2 }, dire_team: { team_name: "Synthetic Alpha", team_id: 1 }, radiant_series_wins: 0, dire_series_wins: 1 }, 0, 0, flipped);
    expect(found(swapped, [tracked({ teamWins: alphaAhead })])).toHaveLength(1);
  });

  test("el marcador no puede retroceder ni avanzar dos mapas ni en los dos equipos a la vez", () => {
    const base = { "synthetic alpha": 1, "synthetic beta": 1 };
    expect(found(steam(2, { radiant_series_wins: 0, dire_series_wins: 1 }), [tracked({ teamWins: base })])).toEqual([]);
    expect(found(steam(2, { radiant_series_wins: 2, dire_series_wins: 2 }), [tracked({ teamWins: base })])).toEqual([]);
    expect(found(steam(2, { radiant_series_wins: 2, dire_series_wins: 1 }), [tracked({ teamWins: base })])).toHaveLength(1);
  });

  test("el mejor de N debe coincidir", () => {
    expect(found(steam(2, { series_type: 2 }))).toEqual([]);
  });
  test("plantel: se admiten dos sustituciones, tres no", () => {
    expect(found(steam(2, {}, 2))[0]?.overlap).toBe(8);
    expect(found(steam(2, {}, 3))).toEqual([]);
    expect(found(steam(2, {}, 6))).toEqual([]);
  });
  test("con cuentas ocultas se exige el mismo porcentaje sobre las conocidas", () => {
    expect(found(steam(2, {}, 0, 2), [tracked({ rosters: rostersOf(steam(2, {}, 0, 2))! })])).toHaveLength(1);
    expect(found(steam(2, {}, 3, 4), [tracked({ rosters: rostersOf(steam(2, {}, 0, 4))! })])).toEqual([]);
  });
  test("con pocas cuentas conocidas no hay evidencia suficiente aunque coincidan todas", () => {
    for (const hidden of [7, 6, 5, 4, 3]) {
      const few = steam(2, {}, 0, hidden);
      expect(rosterOf(few)).toHaveLength(10 - hidden);
      expect(found(few, [tracked({ rosters: rostersOf(few)! })])).toEqual([]);
    }
    const eight = steam(2, {}, 0, 2);
    expect(found(eight, [tracked({ rosters: rostersOf(eight)! })])).toHaveLength(1);
  });
  test("una misma cuenta repetida no cuenta como varios jugadores", () => {
    const account = rosterOf(previous)[0]!;
    const repeated = [account, account, account, account];
    expect(repeated).toHaveLength(4);
    const hostile = { ...steam(2), participants: repeated.map((accountId) => ({ side: "radiant" as const, accountId })) };
    expect(rosterOf(hostile)).toHaveLength(1);
    expect(found(hostile, [tracked({ rosters: { "synthetic alpha": rosterOf(previous).slice(0, 4), "synthetic beta": [] } })])).toEqual([]);
    expect(found(hostile, [tracked({ rosters: { "synthetic alpha": [account, account, account, account], "synthetic beta": [] } })])).toEqual([]);
  });

  test("una predecesora vencida no se usa aunque la memoria aún no la haya descartado", () => {
    expect(found(steam(2), [tracked()], ["2"], MEMORY_TTL_MS)).toHaveLength(1);
    expect(found(steam(2), [tracked()], ["2"], MEMORY_TTL_MS + 1)).toEqual([]);
  });

  test("una predecesora sin vínculo o todavía presente no cuenta", () => {
    expect(found(steam(2), [tracked({ linkedSeriesId: undefined })])).toEqual([]);
    expect(found(steam(2), [tracked()], ["1", "2"])).toEqual([]);
  });
  test("una partida sin liga o con equipos sin nombre no tiene continuidad", () => {
    expect(found(steam(2, { league_id: 0 }))).toEqual([]);
    expect(found(steam(2, { radiant_team: { team_id: 0 } }))).toEqual([]);
  });
});
