import { describe, expect, test } from "bun:test";
import { utcTimestamp } from "../contracts";
import { SERIES_BO3, SERIES_NO_TEAMS } from "../fixtures";
import { adaptPandaScoreMatches, adaptPandaScoreTournaments } from "./pandascore";
import * as raw from "./raw/pandascore";

const AT = utcTimestamp("2030-01-02T12:00:00Z");

function matches(text: string) {
  return adaptPandaScoreMatches(text, AT);
}

function one(extra: Record<string, unknown>) {
  const result = matches(raw.list(raw.match(extra)));
  expect(result.series).toHaveLength(1);
  return { series: result.series[0]!, games: result.games, rejections: result.rejections };
}

describe("escenarios mapeados desde crudos", () => {
  test("F01 y F16: serie BO3 con tres mapas, marcador 1-0 y transmisiones con y sin embed", () => {
    const { series, games, rejections } = one({});
    expect(rejections).toEqual([]);
    expect(series).toEqual(SERIES_BO3);
    expect(games).toEqual([
      { id: "940001", seriesId: "930001", mapNumber: 1, status: "finished" },
      { id: "940002", seriesId: "930001", mapNumber: 2, status: "running" },
      { id: "940003", seriesId: "930001", mapNumber: 3, status: "not_started" },
    ] as never);
    expect(series.broadcasts?.[1] && "embedUrl" in series.broadcasts[1]).toBe(false);
  });

  test("F13: serie sin equipos confirmados, sin listas vacías", () => {
    const result = matches(raw.RAW_F13);
    expect(result.rejections).toEqual([]);
    expect(result.series).toEqual([{ ...SERIES_NO_TEAMS, tournamentId: "910001" as never }]);
    expect(result.games).toEqual([]);
  });

  test("torneo con liga, serie, tier copiado y fechas", () => {
    const result = adaptPandaScoreTournaments(raw.RAW_TOURNAMENTS, AT);
    expect(result).toEqual({
      acquiredAt: AT,
      rejections: [],
      tournaments: [
        {
          id: "910001",
          name: "Synthetic Group Stage",
          leagueId: "911001",
          leagueName: "Synthetic League",
          stage: "Synthetic Season 1 2030",
          providerTier: "synthetic-tier",
          beginAt: "2030-01-01T10:00:00Z",
          endAt: "2030-01-08T22:00:00Z",
        },
      ] as never,
    });
  });

  test("determinista", () => {
    expect(matches(raw.RAW_F01)).toEqual(matches(raw.RAW_F01));
  });
});

describe("reglas", () => {
  test.each([
    ["not_started", "scheduled"],
    ["running", "running"],
    ["finished", "finished"],
    ["canceled", "canceled"],
    ["postponed", "unknown"],
    [7, "unknown"],
  ] as const)("estado de serie %p → %s", (status, expected) => {
    expect(one({ status }).series.status).toBe(expected);
  });

  test("estado de mapa no listado es unknown y sin position no hay número de mapa", () => {
    const { games } = one({ games: [{ id: 1, status: "not_played" }] });
    expect(games).toEqual([{ id: "1", seriesId: "930001", status: "unknown" }] as never);
  });

  test("bestOf sólo con match_type best_of", () => {
    expect("bestOf" in one({ match_type: "first_to" }).series).toBe(false);
  });

  test("marcador incompleto se omite entero", () => {
    const { series, rejections } = one({ results: [{ team_id: 920001, score: 1 }, { team_id: 920002 }] });
    expect("results" in series).toBe(false);
    expect(rejections).toEqual([]);
  });

  test("marcador 0-0 informado por el proveedor se conserva", () => {
    const results = [{ team_id: 920001, score: 0 }, { team_id: 920002, score: 0 }];
    expect(one({ results }).series.results?.map((entry) => entry.wins)).toEqual([0, 0]);
  });

  test("oponente que no es equipo o sin identidad no confirma equipo", () => {
    const { series, rejections } = one({ opponents: [{ type: "Player", opponent: { id: 5 } }, { type: "Team", opponent: {} }], results: [] });
    expect("teams" in series).toBe(false);
    expect(rejections.map((entry) => entry.code)).toEqual(["unsupported_opponent"]);
  });

  test("fechas no normalizadas se omiten", () => {
    for (const scheduled_at of ["2030-01-02T12:00:00+02:00", "2030-02-30T00:00:00Z", "mañana", 5]) {
      const { series, rejections } = one({ scheduled_at });
      expect("scheduledAt" in series).toBe(false);
      expect(rejections.map((entry) => entry.code)).toEqual(["invalid_timestamp"]);
    }
  });

  test("plataforma según el dominio real, sin confundir imitaciones", () => {
    const urls = [
      "https://www.twitch.tv/synthetic_channel",
      "https://youtube.com/synthetic",
      "https://youtu.be/synthetic",
      "https://eviltwitch.tv/x",
      "https://twitch.tv.synthetic.invalid/x",
    ];
    const { series } = one({ streams_list: urls.map((raw_url) => ({ raw_url })) });
    expect(series.broadcasts?.map((entry) => entry.platform)).toEqual(["twitch", "youtube", "youtube", "other", "other"]);
  });

  test("URL no web, con credenciales o ilegible se rechaza", () => {
    const { series, rejections } = one({
      streams_list: [
        { raw_url: "javascript:alert(1)" },
        { raw_url: "https://user:pw@stream.synthetic.invalid/a" },
        { raw_url: "no es una url" },
        { raw_url: "https://stream.synthetic.invalid/ok", embed_url: "data:text/html,x" },
      ],
    });
    expect(series.broadcasts).toEqual([{ url: "https://stream.synthetic.invalid/ok", platform: "other" }]);
    expect(rejections.map((entry) => entry.code)).toEqual(Array(4).fill("invalid_url"));
  });
});

describe("entrada malformada", () => {
  test.each([
    ["", "invalid_json"],
    ["{", "invalid_json"],
    [`{"error":"synthetic"}`, "invalid_shape"],
    ["null", "invalid_shape"],
  ] as const)("%p → %s en ambos adaptadores", (text, code) => {
    expect(matches(text)).toEqual({ acquiredAt: AT, series: [], games: [], rejections: [{ code, path: "$" }] });
    expect(adaptPandaScoreTournaments(text, AT)).toEqual({ acquiredAt: AT, tournaments: [], rejections: [{ code, path: "$" }] });
  });

  test("registros sin id o no objeto se rechazan; un id repetido se descarta entero y el resto se conserva", () => {
    const result = matches(raw.list(null, raw.match({ id: 0 }), raw.match(), raw.match(), raw.match({ id: 930555, games: [] })));
    expect(result.series.map((series) => series.id as string)).toEqual(["930555"]);
    expect(result.games).toEqual([]);
    expect(result.rejections.map((entry) => entry.code)).toEqual(["invalid_record", "invalid_id", "duplicate_id", "duplicate_id"]);
  });

  test("un mapa repetido entre series se descarta en todas sus apariciones", () => {
    const second = { id: 930009, games: [raw.mapGame(940001, 1, "finished", 930009), raw.mapGame(940002, 2, "running", 930009), raw.mapGame(940003, 3, "not_started", 930009)] };
    const result = matches(raw.list(raw.match(), raw.match(second)));
    expect(result.games).toEqual([]);
    expect(result.series.every((series) => !("gameIds" in series))).toBe(true);
    expect(result.rejections.map((entry) => entry.code)).toEqual(Array(6).fill("duplicate_id"));
  });

  test("torneo sin nombre se rechaza; campos inválidos se omiten", () => {
    const result = adaptPandaScoreTournaments(
      raw.list(raw.tournament({ id: 1, name: "" }), raw.tournament({ league_id: "x", league: 3, tier: 1, end_at: null })),
      AT,
    );
    expect(result.tournaments).toHaveLength(1);
    for (const key of ["leagueId", "leagueName", "providerTier", "endAt"]) expect(key in result.tournaments[0]!).toBe(false);
    expect(result.rejections.map((entry) => entry.code)).toEqual([
      "invalid_record",
      "invalid_shape",
      "invalid_id",
      "invalid_text",
    ]);
  });
});
