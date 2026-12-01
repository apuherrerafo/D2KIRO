// D2KIRO LIVE · de dónde salen los datos. Hoy hay una sola fuente: el fixture sintético, siempre rotulado.
//
// El flag `ENABLE_ESPORTS_LIVE_REAL_DATA` lo lee SOLO el servidor (app/esports-live/*/page.tsx), nunca el navegador
// (no lleva prefijo NEXT_PUBLIC_). Apagado por defecto: cualquier valor distinto de "true" exacto es «apagado».
// Encenderlo no conecta nada: no existe todavía una fuente real certificada (depende de TSK-275 y de su backend), así
// que la página muestra «fuente no conectada» en vez de presentar el ejemplo como si fuera real.
import { SYNTHETIC_SNAPSHOT } from "./fixtures";
import type { LiveDataGateway } from "./gateway-adapter";
import type { LiveSnapshot, LiveSourceKind, SyntheticMode } from "./types";

export const REAL_DATA_FLAG = "ENABLE_ESPORTS_LIVE_REAL_DATA";

/** Costura inyectable para el gateway certificado futuro; no se instancia mientras el flag real esté apagado. */
export type CertifiedLiveGateway = LiveDataGateway;

export function isRealDataEnabled(value: string | undefined): boolean {
  return value === "true";
}

export function readRealDataFlag(env: Readonly<Record<string, string | undefined>> = process.env): boolean {
  return isRealDataEnabled(env[REAL_DATA_FLAG]);
}

export function resolveSourceKind(realDataEnabled: boolean): LiveSourceKind {
  if (realDataEnabled) return "real-unavailable";
  return "synthetic";
}

const SYNTHETIC_MODES: readonly SyntheticMode[] = ["ok", "empty", "error", "stale"];

/** Modo de la demostración, tomado de la URL. Solo cambia qué estado del fixture se dibuja; nunca abre otra fuente. */
export function parseSyntheticMode(value: string | null | undefined): SyntheticMode {
  if (value && (SYNTHETIC_MODES as readonly string[]).includes(value)) return value as SyntheticMode;
  return "ok";
}

export class SyntheticLoadError extends Error {
  constructor() {
    super("Fuente de series no disponible (error simulado de la demostración).");
    this.name = "SyntheticLoadError";
  }
}

/** Carga del fixture, sin red. `error` simula una fuente caída; `empty` una fuente sin series. */
export async function loadSyntheticSnapshot(mode: SyntheticMode): Promise<LiveSnapshot> {
  await Promise.resolve();
  if (mode === "error") throw new SyntheticLoadError();
  if (mode === "empty") return { ...SYNTHETIC_SNAPSHOT, series: [] };
  return SYNTHETIC_SNAPSHOT;
}
