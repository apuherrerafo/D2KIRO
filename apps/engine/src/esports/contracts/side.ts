// Lados de juego observados (team 0 y 1 en Steam). Otros valores de team no son jugadores participantes (I06).
export type Side = "radiant" | "dire";

// Cada lado es opcional: un lado ausente no es un lado con valor cero (I05, I13).
export interface BySide<T> {
  readonly radiant?: T;
  readonly dire?: T;
}
