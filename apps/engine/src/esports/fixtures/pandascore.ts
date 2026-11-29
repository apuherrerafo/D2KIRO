// Fixtures SINTÉTICOS del catálogo (PandaScore). Todos los nombres, IDs y URLs son inventados (I11).
// Las URLs usan el TLD reservado .invalid: no resuelven y no apuntan a ningún proveedor real.
import type { Broadcast, Game, PandaScoreTeam, Series, Tournament } from "../contracts";
import { pandaScoreId, utcTimestamp } from "../contracts";

export const SYNTHETIC_TOURNAMENT: Tournament = {
  id: pandaScoreId("910001"),
  name: "Synthetic Cup Season 1",
  leagueId: pandaScoreId("911001"),
  leagueName: "Synthetic League",
  stage: "Synthetic Group Stage",
  providerTier: "synthetic-tier",
  beginAt: utcTimestamp("2030-01-01T10:00:00Z"),
  endAt: utcTimestamp("2030-01-08T22:00:00Z"),
};

export const TEAM_ALPHA: PandaScoreTeam = {
  provider: "pandascore",
  externalId: pandaScoreId("920001"),
  name: "Synthetic Alpha",
};

export const TEAM_BETA: PandaScoreTeam = {
  provider: "pandascore",
  externalId: pandaScoreId("920002"),
  name: "Synthetic Beta",
};

// F16: transmisión sin URL de embed.
export const BROADCAST_NO_EMBED: Broadcast = {
  url: "https://stream.synthetic.invalid/channel-a",
  platform: "other",
  language: "xx",
  official: true,
};

export const BROADCAST_WITH_EMBED: Broadcast = {
  url: "https://stream.synthetic.invalid/channel-b",
  embedUrl: "https://stream.synthetic.invalid/embed/channel-b",
  platform: "other",
  language: "yy",
  official: false,
  main: true,
};

// F01: serie BO3 con tres mapas y marcador 1-0. Mapa 1 finished, mapa 2 running, mapa 3 not_started.
export const SERIES_BO3: Series = {
  id: pandaScoreId("930001"),
  tournamentId: SYNTHETIC_TOURNAMENT.id,
  teams: [TEAM_ALPHA, TEAM_BETA],
  bestOf: 3,
  scheduledAt: utcTimestamp("2030-01-02T12:00:00Z"),
  status: "running",
  results: [
    { teamId: pandaScoreId("920001"), wins: 1 },
    { teamId: pandaScoreId("920002"), wins: 0 },
  ],
  gameIds: [pandaScoreId("940001"), pandaScoreId("940002"), pandaScoreId("940003")],
  broadcasts: [BROADCAST_WITH_EMBED, BROADCAST_NO_EMBED],
};

export const SERIES_BO3_GAMES: readonly Game[] = [
  {
    id: pandaScoreId("940001"),
    seriesId: SERIES_BO3.id,
    mapNumber: 1,
    status: "finished",
    sides: { radiant: TEAM_ALPHA, dire: TEAM_BETA },
  },
  {
    id: pandaScoreId("940002"),
    seriesId: SERIES_BO3.id,
    mapNumber: 2,
    status: "running",
    sides: { radiant: TEAM_BETA, dire: TEAM_ALPHA },
  },
  {
    id: pandaScoreId("940003"),
    seriesId: SERIES_BO3.id,
    mapNumber: 3,
    status: "not_started",
  },
];

// F13: serie sin equipos confirmados (sin `teams`, sin resultado, sin mapas conocidos).
export const SERIES_NO_TEAMS: Series = {
  id: pandaScoreId("930002"),
  tournamentId: SYNTHETIC_TOURNAMENT.id,
  scheduledAt: utcTimestamp("2030-01-05T12:00:00Z"),
  status: "scheduled",
};
