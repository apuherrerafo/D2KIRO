import type { UtcTimestamp } from "./timestamp";
// Disponibilidad de un conjunto de datos. Ausencia no es cero, false ni lista vacía (I05, I13).
export type AvailabilityStatus =
  | "available" // datos completos para lo que la fuente entrega
  | "partial" // faltan partes (jugadores, scoreboard, draft incompleto)
  | "absent" // la fuente no entregó estos datos
  | "stale" // hubo datos, pero son anteriores al último intento de adquisición
  | "unknown"; // no se puede afirmar nada
interface AvailabilityBase {
  // Motivo legible o código corto, opcional.
  readonly reason?: string;
}
// Estados sin garantía de observación previa: lastObservedAt es opcional y, si no se conoce, se omite (nunca se inventa).
export interface NonStaleAvailability extends AvailabilityBase {
  readonly status: Exclude<AvailabilityStatus, "stale">;
  // Timestamp UTC normalizado de la última observación con datos, si existió.
  readonly lastObservedAt?: UtcTimestamp;
}
// "stale" afirma que hubo datos antes: sin lastObservedAt la afirmación no tiene sustento y no compila.
// Tampoco significa que la partida terminó (I10).
export interface StaleAvailability extends AvailabilityBase {
  readonly status: "stale";
  readonly lastObservedAt: UtcTimestamp;
}
export type DataAvailability = NonStaleAvailability | StaleAvailability;
