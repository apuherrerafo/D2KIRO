// Respuestas CRUDAS sintéticas de PandaScore, como texto. Reproducen la forma observada del proveedor con
// identificadores, nombres y URLs inventados (I11). El dominio .invalid no resuelve.
type Json = Record<string, unknown>;

export function list(...items: unknown[]): string {
  return JSON.stringify(items);
}

export function tournament(extra: Json = {}): Json {
  return {
    id: 910001,
    name: "Synthetic Group Stage",
    tier: "synthetic-tier",
    league_id: 911001,
    league: { id: 911001, name: "Synthetic League" },
    serie_id: 912001,
    serie: { id: 912001, full_name: "Synthetic Season 1 2030", name: "Synthetic Season 1" },
    begin_at: "2030-01-01T10:00:00Z",
    end_at: "2030-01-08T22:00:00Z",
    prizepool: null,
    ...extra,
  };
}

export function opponent(id: number, name: string): Json {
  return { type: "Team", opponent: { id, name, acronym: null } };
}

export function mapGame(id: number, position: number, status: string, matchId: number): Json {
  return { id, position, status, match_id: matchId, complete: status === "finished", winner: { id: null, type: "Team" } };
}

export const STREAM_WITH_EMBED: Json = {
  raw_url: "https://stream.synthetic.invalid/channel-b",
  embed_url: "https://stream.synthetic.invalid/embed/channel-b",
  language: "yy",
  official: false,
  main: true,
};

export const STREAM_NO_EMBED: Json = {
  raw_url: "https://stream.synthetic.invalid/channel-a",
  embed_url: null,
  language: "xx",
  official: true,
};

export function match(extra: Json = {}): Json {
  return {
    id: 930001,
    tournament_id: 910001,
    status: "running",
    match_type: "best_of",
    number_of_games: 3,
    scheduled_at: "2030-01-02T12:00:00Z",
    opponents: [opponent(920001, "Synthetic Alpha"), opponent(920002, "Synthetic Beta")],
    results: [
      { team_id: 920001, score: 1 },
      { team_id: 920002, score: 0 },
    ],
    games: [
      mapGame(940001, 1, "finished", 930001),
      mapGame(940002, 2, "running", 930001),
      mapGame(940003, 3, "not_started", 930001),
    ],
    streams_list: [STREAM_WITH_EMBED, STREAM_NO_EMBED],
    ...extra,
  };
}

// F01 y F16
export const RAW_F01 = list(match());

// F13: serie sin equipos confirmados.
export const RAW_F13 = list(
  match({
    id: 930002,
    status: "not_started",
    match_type: null,
    number_of_games: null,
    scheduled_at: "2030-01-05T12:00:00Z",
    opponents: [],
    results: [],
    games: [],
    streams_list: [],
  }),
);

export const RAW_TOURNAMENTS = list(tournament());
