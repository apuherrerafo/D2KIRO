import { describe, expect, test } from "bun:test";
import { inspect } from "node:util";
import { adaptPandaScoreMatches, adaptSteamLiveLeagueGames } from "../adapters";
import * as pandaRaw from "../adapters/raw/pandascore";
import * as steamRaw from "../adapters/raw/steam";
import { leagueId, utcTimestamp } from "../contracts";
import type { LeagueId, LeagueVerdict, LiveSnapshot } from "../contracts";
import { normalizeTeamName } from "./names";
import { EMPTY_MEMORY, MEMORY_TTL_MS } from "./memory";
import type { ResolutionMemory } from "./memory";
import { resolveLiveMatches } from "./resolve";
import type { ResolverOutput } from "./resolve";

const AT = utcTimestamp("2030-01-02T12:20:00Z");
const NOW = Date.parse(AT);
const PRO = leagueId(9990001);
const AMATEUR = leagueId(9990002);
const UNKNOWN = leagueId(9990003);

function classify(id: LeagueId): LeagueVerdict {
  if (id === PRO) return { leagueId: id, classification: "professional", basis: "valve_tier" };
  if (id === AMATEUR) return { leagueId: id, classification: "amateur", basis: "valve_tier" };
  return { leagueId: id, classification: "pending", basis: "unknown_league" };
}

type Fields = Record<string, unknown>;
// Una partida de Steam completa por el adaptador real: Alpha (radiant) vs Beta (dire), mejor de 3, serie 1-0.
function steam(matchId: number, fields: Fields = {}, players = steamRaw.roster(5)): LiveSnapshot {
  const result = adaptSteamLiveLeagueGames(
    steamRaw.envelope(steamRaw.game(matchId, { ...steamRaw.teams(), players, radiant_series_wins: 1, dire_series_wins: 0, ...fields })),
    AT,
  );
  expect(result.rejections).toEqual([]);
  return result.snapshots[0]!;
}
function panda(...matches: Fields[]) {
  const { series, games, rejections } = adaptPandaScoreMatches(pandaRaw.list(...matches.map((fields) => pandaRaw.match(fields))), AT);
  expect(rejections).toEqual([]);
  return { series, games };
}
function resolve(snapshots: LiveSnapshot[], catalog: ReturnType<typeof panda> | null, memory: ResolutionMemory = EMPTY_MEMORY, nowMs = NOW): ResolverOutput {
  return resolveLiveMatches({ snapshots, classify, pandaScore: catalog, memory, nowMs });
}
const only = (output: ResolverOutput) => output.professional[0]!.pandaScore;

describe("clasificación de las partidas", () => {
  test("amateur se excluye y no se conserva ningún dato de la partida", () => {
    const output = resolve([steam(1, { league_id: AMATEUR })], panda({}));
    expect(output.professional).toEqual([]);
    expect(output.excluded).toEqual([{ steamMatchId: "1", leagueId: AMATEUR, reason: "amateur" }] as never);
    expect(output.memory).toEqual([]);
    expect(JSON.stringify(output)).not.toContain("Synthetic");
  });

  test("liga desconocida o sin liga queda pendiente, no se publica como profesional", () => {
    const output = resolve([steam(1, { league_id: UNKNOWN }), steam(2, { league_id: 0 })], panda({}));
    expect(output.professional).toEqual([]);
    expect(output.pending.map((entry) => entry.league?.basis)).toEqual(["unknown_league", undefined]);
    expect(output.pending.map((entry) => entry.snapshot.steamMatchId as string)).toEqual(["1", "2"]);
  });

  test("tres partidas, tres destinos", () => {
    const output = resolve([steam(1), steam(2, { league_id: AMATEUR }), steam(3, { league_id: UNKNOWN })], null);
    expect([output.professional.length, output.excluded.length, output.pending.length]).toEqual([1, 1, 1]);
  });
});

describe("una partida profesional existe aunque PandaScore no la conozca", () => {
  test("sin candidatos en PandaScore se representa con lo que dice Steam", () => {
    const output = resolve([steam(1)], { series: [], games: [] });
    expect(only(output)).toEqual({ status: "unlinked", reason: "no_candidate", evidence: [] });
    expect(output.professional[0]!.snapshot.teams?.radiant?.name).toBe("Synthetic Alpha");
    expect(output.professional[0]!.snapshot.score).toBeUndefined();
  });

  test("PandaScore caído: no se inventa ningún vínculo", () => {
    expect(only(resolve([steam(1)], null))).toEqual({ status: "unlinked", reason: "pandascore_unavailable", evidence: [] });
  });

  test("equipos desconocidos: nunca se vincula", () => {
    const unnamed = steam(1, { radiant_team: { team_id: 0 }, dire_team: { complete: false } });
    expect(only(resolve([unnamed], panda({})))).toEqual({ status: "unlinked", reason: "teams_unknown", evidence: [] });
    const sameName = steam(2, { radiant_team: { team_name: "Alpha" }, dire_team: { team_name: "Team Alpha" } });
    expect(only(resolve([sameName], panda({}))).status).toBe("unlinked");
  });
});

describe("vínculo con PandaScore por evidencia estructural", () => {
  test("mismo mejor de N, mismo marcador de serie y mapa en curso: vínculo inferido, no confirmado", () => {
    const output = resolve([steam(1)], panda({}));
    expect(only(output)).toEqual({
      status: "matched",
      link: {
        status: "matched",
        pandaScoreSeriesId: "930001",
        pandaScoreGameId: "940002",
        steamMatchId: "1",
        association: {
          method: "inferred",
          basis: [{ kind: "series_game_correspondence", detail: "best of 3 with series score 1-0 equal on both providers" }],
          supporting: [
            { kind: "team_name", detail: "both team names equal after normalization" },
            { kind: "scheduled_time", detail: "acquisition inside the scheduled window" },
          ],
        },
      },
    } as never);
  });

  test.each([
    ["un mapa cancelado no se elige", [pandaRaw.mapGame(1, 2, "canceled", 930001), pandaRaw.mapGame(2, 3, "not_started", 930001)]],
    ["dos mapas con el mismo número no se eligen", [pandaRaw.mapGame(1, 2, "not_started", 930001), pandaRaw.mapGame(2, 2, "not_started", 930001)]],
    ["un mapa en curso sin número no se elige", [{ id: 1, status: "running", match_id: 930001 }]],
    ["un mapa ya terminado no se elige", [pandaRaw.mapGame(1, 2, "finished", 930001)]],
    ["un mapa en curso sin número bloquea a otro programado con el número esperado", [{ id: 1, status: "running", match_id: 930001 }, pandaRaw.mapGame(2, 2, "not_started", 930001)]],
  ] as const)("la serie se vincula pero el mapa se omite: %s", (_, games) => {
    const resolution = only(resolve([steam(1)], panda({ games: games as never })));
    expect(resolution.status).toBe("matched");
    if (resolution.status === "matched") expect("pandaScoreGameId" in resolution.link).toBe(false);
  });

  test("un mapa cancelado y otro programado con números distintos: se nombra el programado", () => {
    const resolution = only(resolve([steam(1)], panda({ games: [pandaRaw.mapGame(1, 1, "canceled", 930001), pandaRaw.mapGame(2, 2, "not_started", 930001)] })));
    expect(resolution.status === "matched" && resolution.link.pandaScoreGameId).toBe("2" as never);
  });

  test("los lados pueden ir invertidos entre proveedores", () => {
    const swapped = steam(1, { radiant_team: { team_name: "Synthetic Beta", team_id: 2 }, dire_team: { team_name: "Synthetic Alpha", team_id: 1 }, radiant_series_wins: 0, dire_series_wins: 1 });
    expect(only(resolve([swapped], panda({}))).status).toBe("matched");
  });

  test("nombre y hora solos no bastan: sin serie declarada queda sin vincular, con la evidencia débil visible", () => {
    const noSeries = steam(1, { series_type: 0 });
    expect(only(resolve([noSeries], panda({})))).toEqual({
      status: "unlinked",
      reason: "insufficient_evidence",
      evidence: [
        { kind: "team_name", detail: "both team names equal after normalization" },
        { kind: "scheduled_time", detail: "acquisition inside the scheduled window" },
      ],
    });
  });

  test.each([
    ["mejor de N distinto", { series_type: 2 }, {}],
    ["marcador de serie distinto", { radiant_series_wins: 0, dire_series_wins: 1 }, {}],
    ["serie ya decidida según Steam", { radiant_series_wins: 2, dire_series_wins: 0 }, {}],
    ["mapa en curso de PandaScore no es el que juega Steam", {}, { games: [{ id: 1, position: 1, status: "running", match_id: 930001 }] }],
    ["dos mapas en curso a la vez", {}, { games: [pandaRaw.mapGame(1, 2, "running", 930001), pandaRaw.mapGame(2, 2, "running", 930001)] }],
    ["la serie ya terminó", {}, { status: "finished" }],
    ["la serie está cancelada", {}, { status: "canceled" }],
    ["horario programado muy anterior", {}, { scheduled_at: "2030-01-01T00:00:00Z" }],
    ["horario programado muy posterior", {}, { scheduled_at: "2030-01-02T18:00:00Z" }],
    ["otros equipos", {}, { opponents: [pandaRaw.opponent(1, "Other One"), pandaRaw.opponent(2, "Other Two")], results: [{ team_id: 1, score: 1 }, { team_id: 2, score: 0 }] }],
  ] as const)("contradicción descarta al candidato: %s", (_, steamFields, pandaFields) => {
    expect(only(resolve([steam(1, steamFields as Fields)], panda(pandaFields as Fields)))).toEqual({ status: "unlinked", reason: "no_candidate", evidence: [] });
  });

  test("los nombres se comparan sin acentos, mayúsculas ni palabras de organización", () => {
    expect(normalizeTeamName("  Team  ÁLPHA! ")).toBe("alpha");
    expect(normalizeTeamName("Alpha Esports")).toBe("alpha");
    expect(normalizeTeamName("Team")).toBe("team");
    expect(normalizeTeamName("???")).toBeUndefined();
    const accented = steam(1, { radiant_team: { team_name: "SYNTHÉTIC ALPHA", team_id: 1 } });
    expect(only(resolve([accented], panda({}))).status).toBe("matched");
  });
});

describe("asociaciones ambiguas no se resuelven", () => {
  test("dos series de PandaScore compatibles: ninguna se elige", () => {
    const second = { id: 930777, games: [pandaRaw.mapGame(941001, 2, "running", 930777)] };
    expect(only(resolve([steam(1)], panda({}, second)))).toEqual({ status: "ambiguous", reason: "multiple_series", seriesIds: ["930001", "930777"] } as never);
  });

  test("dos lobbies de Steam reclaman la misma serie: ambos quedan ambiguos y ninguno recibe sus estadísticas", () => {
    const output = resolve([steam(1), steam(2)], panda({}));
    for (const match of output.professional) {
      expect(match.pandaScore).toMatchObject({ status: "ambiguous", reason: "multiple_lobbies" });
      const resolution = match.pandaScore as Extract<typeof match.pandaScore, { reason: "multiple_lobbies" }>;
      expect(resolution.link.candidates.map((candidate) => candidate.steamMatchId as string)).toEqual(["1", "2"]);
      expect("steamMatchId" in resolution.link).toBe(false);
    }
    expect(output.memory.every((entry) => entry.linkedSeriesId === undefined)).toBe(true);
  });
});

describe("marcadores contradictorios del proveedor", () => {
  const conflicting = [{ team_id: 920001, score: 1 }, { team_id: 920001, score: 0 }, { team_id: 920002, score: 0 }];

  test("el adaptador rechaza la serie entera, no la vuelve \"sin marcador\": el resolver nunca la ve", () => {
    const { series, games, rejections } = adaptPandaScoreMatches(pandaRaw.list(pandaRaw.match({ results: conflicting })), AT);
    expect(rejections).toEqual([{ code: "duplicate_id", path: "$[0].results" }]);
    expect([series, games]).toEqual([[], []]);
    // Flujo completo adaptador → resolver, también con continuidad de plantel: no hay serie que heredar.
    expect(only(resolve([steam(1)], { series, games }))).toEqual({ status: "unlinked", reason: "no_candidate", evidence: [] });
  });

  test("aunque un catálogo llegue con ellos, el candidato se descarta en vez de elegir el primero", () => {
    const catalog = panda({});
    const hostile = { ...catalog, series: [{ ...catalog.series[0]!, results: conflicting.map((entry) => ({ teamId: String(entry.team_id) as never, wins: entry.score })) }] };
    expect(only(resolve([steam(1)], hostile))).toEqual({ status: "unlinked", reason: "no_candidate", evidence: [] });
    // Mismos datos sin la contradicción: se vincula.
    expect(only(resolve([steam(1)], panda({}))).status).toBe("matched");
  });
});

describe("mapas que declaran otra serie", () => {
  test("una serie con un mapa cuyo match_id es de otra serie se rechaza entera: el resolver nunca publica ese mapa", () => {
    const foreign = { games: [pandaRaw.mapGame(940001, 1, "finished", 930001), pandaRaw.mapGame(940002, 2, "running", 930777), pandaRaw.mapGame(940003, 3, "not_started", 930001)] };
    const { series, games, rejections } = adaptPandaScoreMatches(pandaRaw.list(pandaRaw.match(foreign)), AT);
    expect(rejections).toEqual([{ code: "inconsistent_reference", path: "$[0].games" }]);
    expect([series, games]).toEqual([[], []]);
    expect(only(resolve([steam(1)], { series, games }))).toEqual({ status: "unlinked", reason: "no_candidate", evidence: [] });
  });

  test.each(["x", -4, 0, 1.5])("un match_id ilegible (%p) también contradice a la serie: nunca se adivina", (matchId) => {
    const broken = { games: [{ id: 940002, position: 2, status: "running", match_id: matchId }] };
    const { series, games, rejections } = adaptPandaScoreMatches(pandaRaw.list(pandaRaw.match(broken)), AT);
    expect(rejections).toEqual([{ code: "inconsistent_reference", path: "$[0].games" }]);
    expect([series, games]).toEqual([[], []]);
  });

  test("un mapa sin match_id declarado se acepta (el dato no es obligatorio), uno coherente también", () => {
    const loose = { games: [{ id: 940002, position: 2, status: "running" }, pandaRaw.mapGame(940003, 3, "not_started", 930001)] };
    const { series, games, rejections } = adaptPandaScoreMatches(pandaRaw.list(pandaRaw.match(loose)), AT);
    expect(rejections).toEqual([]);
    expect([series.length, games.length]).toEqual([1, 2]);
  });
});

describe("marcadores de equipos ajenos a la serie", () => {
  const stranger = [{ team_id: 920001, score: 1 }, { team_id: 920002, score: 0 }, { team_id: 920999, score: 2 }];

  test("el adaptador rechaza la serie entera si un marcador es de un equipo que no es oponente", () => {
    const { series, games, rejections } = adaptPandaScoreMatches(pandaRaw.list(pandaRaw.match({ results: stranger })), AT);
    expect(rejections).toEqual([{ code: "inconsistent_reference", path: "$[0].results" }]);
    expect([series, games]).toEqual([[], []]);
  });

  test("aunque un catálogo llegue con él, el candidato se descarta", () => {
    const catalog = panda({});
    const hostile = { ...catalog, series: [{ ...catalog.series[0]!, results: [...catalog.series[0]!.results!, { teamId: "920999" as never, wins: 2 }] }] };
    expect(only(resolve([steam(1)], hostile))).toEqual({ status: "unlinked", reason: "no_candidate", evidence: [] });
    expect(only(resolve([steam(1)], panda({}))).status).toBe("matched");
  });
});

describe("equipos que se contradicen", () => {
  const opponents = [pandaRaw.opponent(920001, "Synthetic Alpha"), pandaRaw.opponent(920001, "Synthetic Beta")];

  test("el adaptador rechaza la serie entera cuando los dos oponentes tienen el mismo id", () => {
    const { series, games, rejections } = adaptPandaScoreMatches(pandaRaw.list(pandaRaw.match({ opponents })), AT);
    expect(rejections).toEqual([{ code: "duplicate_id", path: "$[0].opponents" }]);
    expect([series, games]).toEqual([[], []]);
  });

  test("aunque un catálogo llegue con ellos, un único marcador no puede igualar un 1-1 de Steam", () => {
    const base = panda({});
    const serie = base.series[0]!;
    const hostile = {
      series: [{ ...serie, teams: serie.teams!.map((team) => ({ ...team, externalId: "920001" as never })), results: [{ teamId: "920001" as never, wins: 1 }] }],
      games: [{ id: "1" as never, seriesId: serie.id, mapNumber: 3, status: "running" as const }],
    };
    const tied = steam(1, { radiant_series_wins: 1, dire_series_wins: 1 });
    expect(only(resolve([tied], hostile))).toEqual({ status: "unlinked", reason: "no_candidate", evidence: [] });
  });
});

describe("series descartadas no contaminan a otras", () => {
  test("una serie rechazada por id repetido o inválido tampoco aporta sus mapas al conteo de duplicados", () => {
    const survivor = { id: 930009, games: [pandaRaw.mapGame(940001, 1, "running", 930009)] };
    const { series, games, rejections } = adaptPandaScoreMatches(pandaRaw.list(pandaRaw.match(), pandaRaw.match(), pandaRaw.match({ id: 0 }), pandaRaw.match(survivor)), AT);
    expect(series.map((entry) => entry.id as string)).toEqual(["930009"]);
    expect(games.map((game) => game.id as string)).toEqual(["940001"]);
    expect(rejections.map((entry) => entry.code)).toEqual(["duplicate_id", "duplicate_id", "invalid_id"]);
  });

  test("un mapa de una serie rechazada con el mismo id que el de una serie válida no invalida a la válida", () => {
    const rejected = { id: 930888, opponents: [pandaRaw.opponent(920001, "Synthetic Alpha"), pandaRaw.opponent(920001, "Synthetic Beta")], games: [pandaRaw.mapGame(940002, 2, "running", 930888)] };
    const { series, games, rejections } = adaptPandaScoreMatches(pandaRaw.list(pandaRaw.match(), pandaRaw.match(rejected)), AT);
    expect(series.map((entry) => entry.id as string)).toEqual(["930001"]);
    expect(games.map((game) => game.id as string)).toEqual(["940001", "940002", "940003"]);
    expect(rejections.map((entry) => entry.code)).toEqual(["duplicate_id"]);
  });
});

describe("exclusividad global entre series y lobbies", () => {
  test("un lobby que duda entre dos series las disputa: la que reclama otro lobby tampoco se le asigna", () => {
    // Serie X: mejor de 3. Serie Y: mejor de 5, mismos equipos. A declara mejor de 3 y encaja sólo con X; B no declara
    // serie y encaja con X y con Y (sólo evidencia débil).
    const catalog = panda({}, { id: 930777, number_of_games: 5, games: [pandaRaw.mapGame(941001, 2, "running", 930777)] });
    const a = steam(1);
    const b = steam(2, { series_type: 0 });
    expect(only(resolve([a], catalog)).status).toBe("matched");
    const output = resolve([a, b], catalog);
    const [first, second] = output.professional.map((match) => match.pandaScore);
    expect(first).toMatchObject({ status: "ambiguous", reason: "multiple_lobbies" });
    expect(first?.status === "ambiguous" && first.reason === "multiple_lobbies" && first.link.candidates.map((candidate) => candidate.steamMatchId as string)).toEqual(["1", "2"]);
    expect(second).toEqual({ status: "ambiguous", reason: "multiple_series", seriesIds: ["930001", "930777"] } as never);
    expect(output.memory.every((entry) => entry.linkedSeriesId === undefined)).toBe(true);
  });
});

describe("una partida de liga pendiente también disputa la serie", () => {
  test("el lobby profesional no se vincula si otro, de una liga sin clasificar, encaja con la misma serie", () => {
    const real = steam(1);
    const unclassified = steam(2, { league_id: UNKNOWN });
    expect(only(resolve([real], panda({}))).status).toBe("matched");
    const output = resolve([real, unclassified], panda({}));
    const resolution = only(output);
    expect(resolution).toMatchObject({ status: "ambiguous", reason: "multiple_lobbies" });
    expect(resolution.status === "ambiguous" && resolution.reason === "multiple_lobbies" && resolution.link.candidates.map((candidate) => candidate.steamMatchId as string)).toEqual(["1", "2"]);
    expect(output.pending).toHaveLength(1);
    // La partida pendiente disputa la serie pero no se recuerda: sólo las profesionales alimentan la memoria.
    expect(output.memory.map((entry) => entry.steamMatchId as string)).toEqual(["1"]);
  });

  test("un lobby amateur con los mismos equipos y marcador también disputa la serie, sin que se conserve nada de él", () => {
    const real = steam(1);
    const amateur = steam(2, { league_id: AMATEUR });
    const output = resolve([real, amateur], panda({}));
    const resolution = only(output);
    expect(resolution).toMatchObject({ status: "ambiguous", reason: "multiple_lobbies" });
    expect(resolution.status === "ambiguous" && resolution.reason === "multiple_lobbies" && resolution.link.candidates.map((candidate) => candidate.steamMatchId as string)).toEqual(["1", "2"]);
    expect(output.excluded).toEqual([{ steamMatchId: "2", leagueId: AMATEUR, reason: "amateur" }] as never);
    expect(output.memory.map((entry) => entry.steamMatchId as string)).toEqual(["1"]);
    expect(output.professional).toHaveLength(1);
  });

  test("una partida amateur con equipos distintos no disputa nada", () => {
    const amateur = steam(2, { league_id: AMATEUR, radiant_team: { team_name: "Other One", team_id: 7 }, dire_team: { team_name: "Other Two", team_id: 8 } });
    expect(only(resolve([steam(1), amateur], panda({}))).status).toBe("matched");
  });
});

describe("continuidad entre mapas y remakes", () => {
  const lagging = { results: [{ team_id: 920001, score: 0 }, { team_id: 920002, score: 0 }], games: [pandaRaw.mapGame(940001, 1, "running", 930001)] };
  // Mapa 1: marcador 0-0, vinculado por evidencia estructural.
  const map1 = () => steam(1, { radiant_series_wins: 0, dire_series_wins: 0 });
  const linkedMemory = () => {
    const first = resolve([map1()], panda({ results: [{ team_id: 920001, score: 0 }, { team_id: 920002, score: 0 }], games: [pandaRaw.mapGame(940001, 1, "running", 930001)] }));
    expect(only(first).status).toBe("matched");
    return first.memory;
  };
  const map2 = (players = steamRaw.roster(5)) => steam(2, { radiant_series_wins: 1, dire_series_wins: 0 }, players);

  test("el mapa siguiente hereda el vínculo aunque PandaScore vaya un mapa por detrás", () => {
    const output = resolve([map2()], panda(lagging), linkedMemory());
    const resolution = only(output);
    expect(resolution.status).toBe("matched");
    if (resolution.status === "matched" && resolution.link.association.method === "inferred") {
      expect(resolution.link.association.basis.map((entry) => entry.kind)).toEqual(["roster_account_overlap"]);
      expect(resolution.link.steamMatchId as string).toBe("2");
      expect(resolution.link.pandaScoreGameId).toBeUndefined();
    }
  });

  test("con continuidad pero sin marcador de PandaScore la serie se hereda y ningún mapa se nombra", () => {
    const noResults = { results: [], games: [pandaRaw.mapGame(940002, 2, "running", 930001)] };
    const resolution = only(resolve([map2()], panda(noResults), linkedMemory()));
    expect(resolution.status).toBe("matched");
    if (resolution.status === "matched") expect("pandaScoreGameId" in resolution.link).toBe(false);
  });

  test("sin memoria (arranque en frío) el mismo mapa no se vincula", () => {
    expect(only(resolve([map2()], panda(lagging)))).toMatchObject({ status: "unlinked", reason: "insufficient_evidence" });
  });

  test("un remake (mismo marcador, otro match_id) con sustituciones sigue vinculado", () => {
    const substituted = steamRaw.roster(5).map((player, index) => (index === 0 || index === 6 ? { ...player, account_id: 770000 + index } : player));
    const remake = steam(3, { radiant_series_wins: 0, dire_series_wins: 0 }, substituted);
    const output = resolve([remake], panda({ results: [{ team_id: 920001, score: 0 }, { team_id: 920002, score: 0 }], games: [pandaRaw.mapGame(940001, 1, "running", 930001)] }), linkedMemory());
    const resolution = only(output);
    expect(resolution.status).toBe("matched");
    if (resolution.status === "matched" && resolution.link.association.method === "inferred") {
      expect(resolution.link.association.basis.map((entry) => entry.kind)).toContain("roster_account_overlap");
    }
  });

  test("con el plantel distinto no hay continuidad", () => {
    const other = steamRaw.roster(5).map((player) => ({ ...player, account_id: (player.account_id as number) + 5000 }));
    expect(only(resolve([map2(other)], panda(lagging), linkedMemory())).status).toBe("unlinked");
  });

  test("si la partida anterior sigue en la lectura es un lobby duplicado, no una continuación", () => {
    const output = resolve([map2(), map1()], panda(lagging), linkedMemory());
    expect(output.professional.find((match) => (match.snapshot.steamMatchId as string) === "2")!.pandaScore.status).toBe("unlinked");
  });

  test("otra liga, otros equipos o un marcador que salta no heredan", () => {
    const memory = linkedMemory();
    const skip = steam(2, { radiant_series_wins: 2, dire_series_wins: 0 });
    expect(only(resolve([skip], panda(lagging), memory)).status).toBe("unlinked");
    const other = steam(2, { radiant_series_wins: 1, dire_series_wins: 0, radiant_team: { team_name: "Synthetic Gamma", team_id: 9 } });
    expect(only(resolve([other], panda(lagging), memory)).status).toBe("unlinked");
  });

  test("tras más de seis horas sin lecturas una partida nueva no hereda la serie antigua", () => {
    const stale = resolve([map2()], panda(lagging), linkedMemory(), NOW + MEMORY_TTL_MS + 1);
    expect(only(stale).status).toBe("unlinked");
    expect(only(resolve([map2()], panda(lagging), linkedMemory(), NOW + MEMORY_TTL_MS - 1)).status).toBe("matched");
  });

  test("un 0-1 no continúa a un 1-0 aunque el total coincida: sin marcador de PandaScore no se hereda", () => {
    const noResults = { results: [], games: [pandaRaw.mapGame(940002, 2, "running", 930001)] };
    const alphaAhead = steam(1, { radiant_series_wins: 1, dire_series_wins: 0 });
    const first = resolve([alphaAhead], panda({ results: [{ team_id: 920001, score: 1 }, { team_id: 920002, score: 0 }] }));
    expect(only(first).status).toBe("matched");
    const betaAhead = steam(2, { radiant_series_wins: 0, dire_series_wins: 1 });
    expect(only(resolve([betaAhead], panda(noResults), first.memory)).status).toBe("unlinked");
    const remake = steam(3, { radiant_series_wins: 1, dire_series_wins: 0 });
    expect(only(resolve([remake], panda(noResults), first.memory)).status).toBe("matched");
  });

  test("la memoria olvida lo que no vuelve a aparecer", () => {
    const memory = linkedMemory();
    expect(resolve([], panda({}), memory, NOW + MEMORY_TTL_MS - 1).memory).toHaveLength(1);
    expect(resolve([], panda({}), memory, NOW + MEMORY_TTL_MS + 1).memory).toHaveLength(0);
  });

  test("predecesoras de dos series distintas: la continuidad es ambigua y no se usa", () => {
    const memory = [...linkedMemory(), { ...linkedMemory()[0]!, steamMatchId: "99" as never, linkedSeriesId: "930999" as never }];
    expect(only(resolve([map2()], panda(lagging), memory)).status).toBe("unlinked");
  });
});

describe("identificadores privados", () => {
  const withAccounts = (account: number) => steamRaw.roster(5).map((player) => ({ ...player, account_id: account + (player.account_id as number) }));

  test("ni la salida ni la memoria, serializadas o inspeccionadas, contienen un account_id", () => {
    const snapshot = steam(1, {}, withAccounts(100_000_000));
    const output = resolve([snapshot], panda({}));
    const everything = [JSON.stringify(output), inspect(output, { depth: 12 }), JSON.stringify(output.memory), inspect(output.memory, { depth: 6 })].join("\n");
    for (const id of snapshot.participants!.map((entry) => entry.accountId!.reveal())) expect(everything).not.toContain(id);
    expect(Object.values(output.memory[0]!.rosters).flat()).toHaveLength(10);
  });

  test("lo excluido no retiene identificadores", () => {
    const output = resolve([steam(1, { league_id: AMATEUR }, withAccounts(100_000_000))], panda({}));
    expect(JSON.stringify(output)).not.toContain("accountId");
    expect(output.memory).toEqual([]);
  });

  test("determinista: la misma entrada da el mismo resultado", () => {
    const run = () => JSON.stringify(resolve([steam(1), steam(2, { league_id: AMATEUR })], panda({})));
    expect(run()).toBe(run());
  });
});
