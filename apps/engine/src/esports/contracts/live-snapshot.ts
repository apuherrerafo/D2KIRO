import type { DataAvailability } from "./data-availability";
import type { Draft } from "./draft";
import type { SteamId } from "./ids";
import type { Observer, Participant } from "./participants";
import type { PlayerStats } from "./player-stats";
import type { BySide } from "./side";
import type { UtcTimestamp } from "./timestamp";
import type { SteamTeam } from "./team";

// Observación puntual de un mapa Steam. Sólo identidad Steam: no contiene IDs de PandaScore (I02). El scoreboard es
// opcional (I04), por lo que todo lo que depende de él es opcional.
export interface LiveSnapshot {
  readonly steamMatchId: SteamId;
  // lobby_id puede superar Number.MAX_SAFE_INTEGER: string.
  readonly lobbyId?: SteamId;
  // Timestamp UTC normalizado de adquisición.
  readonly acquiredAt: UtcTimestamp;
  readonly availability: DataAvailability;
  // Reloj de partida en segundos (scoreboard.duration).
  readonly gameTimeSeconds?: number;
  // stream_delay_s declarado por la fuente. NO mide la sincronización con el video (I09).
  readonly declaredStreamDelaySeconds?: number;
  readonly teams?: BySide<SteamTeam>;
  readonly score?: BySide<number>;
  readonly draft?: Draft;
  readonly participants?: readonly Participant[];
  // Observadores vistos en players, separados de los participantes (I06).
  readonly observers?: readonly Observer[];
  readonly playerStats?: readonly PlayerStats[];
  // Sólo se informa un lado cuando todos los jugadores de ese lado traen netWorth; si no, se omite.
  readonly netWorth?: BySide<number>;
  // Máscaras crudas de objetivos. No se interpretan en este módulo.
  readonly towerStateMask?: BySide<number>;
  readonly barracksStateMask?: BySide<number>;
  readonly roshanRespawnTimerSeconds?: number;
}
