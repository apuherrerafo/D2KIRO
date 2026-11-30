import type { PandaScoreId } from "./ids";
import type { BySide } from "./side";
import type { PandaScoreTeam } from "./team";

// Un mapa individual de una serie (no la serie completa).
export type GameStatus = "not_started" | "running" | "finished" | "canceled" | "unknown";

export interface Game {
  readonly id: PandaScoreId;
  readonly seriesId?: PandaScoreId;
  // Sólo cuando el proveedor confirma el número de mapa. Nunca se deriva del marcador de la serie.
  readonly mapNumber?: number;
  readonly status: GameStatus;
  readonly sides?: BySide<PandaScoreTeam>;
}
