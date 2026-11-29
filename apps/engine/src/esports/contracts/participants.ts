import type { SteamId } from "./ids";
import type { Side } from "./side";

// El array players de Steam mezcla jugadores y observadores. Sólo team 0 y 1 son participantes con lado; cualquier
// otro valor es un observador y no tiene lado (I06).
export interface Participant {
  readonly side: Side;
  readonly accountId?: SteamId;
  readonly name?: string;
}

export interface Observer {
  readonly accountId?: SteamId;
  readonly name?: string;
}
