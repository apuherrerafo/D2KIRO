import type { DataAvailability } from "./data-availability";
import type { AccountId } from "./account-id";
import type { HeroId } from "./ids";
import type { BySide, Side } from "./side";
// Un héroe no seleccionado (hero_id 0 en la fuente) NUNCA se representa como HeroId (I07): no hay asignación para ese
// jugador y, en un pick o ban, no hay elemento. HeroId se define en ids.ts como tipo nominal.
// Picks y bans observados en el scoreboard, por lado. La fuente no entrega el orden global del draft y este contrato
// no lo reconstruye.
export interface ScoreboardDraft {
  readonly picks?: BySide<readonly HeroId[]>;
  readonly bans?: BySide<readonly HeroId[]>;
}
// Héroe observado en el array principal players (distinto de un pick del scoreboard). Existe sólo si el jugador tiene
// un héroe seleccionado.
export interface PlayerHeroAssignment {
  readonly side: Side;
  readonly accountId?: AccountId;
  readonly heroId: HeroId;
}
export interface Draft {
  readonly availability: DataAvailability;
  // Presente sólo si la partida trajo scoreboard.
  readonly scoreboard?: ScoreboardDraft;
  // Presente sólo si se observaron héroes en players. Sólo participantes, nunca observadores (I06).
  readonly playerHeroes?: readonly PlayerHeroAssignment[];
}
