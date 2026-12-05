// ggcopilot LIVE · de dónde salen los datos.
//
// El flag `ENABLE_ESPORTS_LIVE_REAL_DATA` lo lee SOLO el servidor (app/esports-live/*/page.tsx), nunca el navegador
// (no lleva prefijo NEXT_PUBLIC_). Apagado por defecto: cualquier valor distinto de "true" exacto es «apagado».
// Con el flag encendido, el servidor entrega la proyección autenticada del collector. Los fixtures siguen siendo
// únicamente una herramienta de desarrollo: una respuesta real vacía se conserva vacía.
import { SYNTHETIC_SNAPSHOT } from "./fixtures";
import type { LiveSnapshot, LiveSourceKind, SyntheticMode } from "./types";

export const REAL_DATA_FLAG = "ENABLE_ESPORTS_LIVE_REAL_DATA";

export function isRealDataEnabled(value: string | undefined): boolean {
  return value === "true";
}

export function readRealDataFlag(env: Readonly<Record<string, string | undefined>> = process.env): boolean {
  return isRealDataEnabled(env[REAL_DATA_FLAG]);
}

export function resolveSourceKind(realDataEnabled: boolean): LiveSourceKind {
  if (realDataEnabled) return "real";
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

/** Authenticated collector projection. Empty is a real, explicit state -- never a fixture fallback. */
export const REAL_MAX_AGE_MS = 90_000;
export async function loadRealSnapshot(fetchImpl: typeof fetch = fetch, now = Date.now()): Promise<LiveSnapshot> {
  const response = await fetchImpl("/engine/api/esports/live", { cache: "no-store", signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error("live_projection_unavailable");
  const payload: unknown = await response.json();
  if (!isRecord(payload) || !Array.isArray(payload.matches)) throw new Error("live_projection_invalid");
  const fresh = payload.matches.filter((item) => {
    if (!isRecord(item) || item.dataStatus !== "available" || !isRecord(item.latest) || !validTime(item.latest.acquiredAt)) return false;
    const age = now - Date.parse(item.latest.acquiredAt);
    return age >= 0 && age < REAL_MAX_AGE_MS;
  });
  const matches = fresh.flatMap(toSeries);
  const observed = fresh.flatMap((item) => isRecord(item) && isRecord(item.latest) && validTime(item.latest.acquiredAt) ? [item.latest.acquiredAt] : []);
  const oldest = observed.sort((a, b) => Date.parse(a) - Date.parse(b))[0];
  return { generatedAt: oldest ?? new Date(now).toISOString(), origin: "real", tournaments: [], series: matches };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toSeries(value: unknown): import("./types").Series[] {
  if (!isRecord(value) || typeof value.steamMatchId !== "string" || !/^[1-9]\d{0,19}$/.test(value.steamMatchId) || !isRecord(value.latest)) return [];
  const latest = value.latest;
  const presentation = isRecord(latest.presentation) ? latest.presentation : {};
  const teams = isRecord(presentation.teams) ? presentation.teams : {};
  const side = (name: "radiant" | "dire", index: 0 | 1) => {
    const team = teams[name];
    if (!isRecord(team) || typeof team.name !== "string") return null;
    return { id: typeof team.externalId === "string" ? team.externalId : `${value.steamMatchId}-${index}`, name: team.name, tag: "" };
  };
  const seriesScore = isRecord(presentation.seriesWins) ? numberPair(presentation.seriesWins.radiant, presentation.seriesWins.dire) : null;
  const bestOf = presentation.bestOf === 3 || presentation.bestOf === 5 ? presentation.bestOf : null;
  return [{ id: value.steamMatchId, status: "LIVE", tournamentId: null, teams: [side("radiant", 0), side("dire", 1)], bestOf, scheduledAt: null, startedAt: null, score: seriesScore, currentMap: null, mapClockSec: finiteInteger(latest.gameTimeSeconds) ? latest.gameTimeSeconds : null, verification: "PROVIDER_REPORTED", sources: [{ provider: "steam", originalId: value.steamMatchId }], review: [], flags: ["LIVE_UNCONFIRMED"], maps: [], streamUrl: null, sidesKnown: true }];
}

function validTime(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

function finiteInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value);
}

function numberPair(left: unknown, right: unknown): [number, number] | null {
  return finiteInteger(left) && left >= 0 && finiteInteger(right) && right >= 0 ? [left, right] : null;
}
