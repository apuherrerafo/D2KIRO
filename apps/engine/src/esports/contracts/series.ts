import type { Broadcast } from "./broadcast";
import type { PandaScoreId } from "./ids";
import type { PandaScoreTeam } from "./team";
import type { UtcTimestamp } from "./timestamp";

// Una serie (best-of) contiene varios mapas individuales. Un mapa es un Game, nunca una Series (I03).
export type SeriesStatus = "scheduled" | "running" | "finished" | "canceled" | "unknown";

export interface SeriesTeamResult {
  readonly teamId: PandaScoreId;
  // Mapas ganados en la serie. Ausente el resultado completo = no disponible, no 0-0.
  readonly wins: number;
}

export interface Series {
  readonly id: PandaScoreId;
  readonly tournamentId?: PandaScoreId;
  // Sólo equipos confirmados. Sin equipos confirmados se omite el campo (no lista vacía).
  readonly teams?: readonly PandaScoreTeam[];
  readonly bestOf?: number;
  // Timestamp UTC normalizado.
  readonly scheduledAt?: UtcTimestamp;
  readonly status: SeriesStatus;
  readonly results?: readonly SeriesTeamResult[];
  // Referencias a los mapas (Game.id) de esta serie.
  readonly gameIds?: readonly PandaScoreId[];
  readonly broadcasts?: readonly Broadcast[];
}
