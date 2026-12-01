import type { AccountId } from "./account-id";
import type { HeroId } from "./ids";
import type { Side } from "./side";

// Slot de ítem: number = ID de ítem observado; null = slot observado vacío. Un slot no observado no existe en el array.
export type ItemSlot = number | null;

export type ItemSlots = readonly [ItemSlot, ItemSlot, ItemSlot, ItemSlot, ItemSlot, ItemSlot];

// Estadísticas de un jugador PARTICIPANTE. Todo campo de telemetría es opcional: un campo ausente significa "la fuente
// no lo entregó" y jamás se convierte en 0 (I05). Un 0 explícito es un valor observado.
export interface PlayerStats {
  readonly side: Side;
  readonly playerSlot?: number;
  readonly accountId?: AccountId;
  // Ausente = sin héroe seleccionado o no informado (nunca 0, I07).
  readonly heroId?: HeroId;
  readonly kills?: number;
  readonly deaths?: number;
  readonly assists?: number;
  readonly lastHits?: number;
  readonly denies?: number;
  readonly level?: number;
  readonly goldPerMin?: number;
  readonly xpPerMin?: number;
  readonly netWorth?: number;
  // Oro disponible (gold en el scoreboard).
  readonly gold?: number;
  readonly items?: ItemSlots;
  readonly position?: { readonly x: number; readonly y: number };
  readonly ultimateCooldown?: number;
  readonly respawnTimer?: number;
}
