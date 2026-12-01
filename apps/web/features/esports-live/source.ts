// D2KIRO LIVE · de dónde salen los datos. Hoy hay una sola fuente: el fixture sintético, siempre rotulado.
//
// El flag `ENABLE_ESPORTS_LIVE_REAL_DATA` lo lee SOLO el servidor (app/esports-live/*/page.tsx), nunca el navegador
// (no lleva prefijo NEXT_PUBLIC_). Apagado por defecto: cualquier valor distinto de "true" exacto es «apagado».
// Encenderlo no conecta nada: no existe todavía una fuente real certificada (depende de TSK-275 y de su backend), así
// que la página muestra «fuente no conectada» en vez de presentar el ejemplo como si fuera real.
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
export async function loadRealSnapshot(): Promise<LiveSnapshot> {
  const response = await fetch("/engine/api/esports/live", { cache: "no-store" });
  if (!response.ok) throw new Error("live_projection_unavailable");
  const payload: unknown = await response.json();
  if (!isRecord(payload) || !Array.isArray(payload.matches)) throw new Error("live_projection_invalid");
  const matches = payload.matches.flatMap(toSeries);
  const tournaments = [...new Set(matches.map((series) => series.tournamentId).filter((id): id is string => id !== null))]
    .map((id) => ({ id, name: `Liga #${id}` }));
  return { generatedAt: new Date().toISOString(), origin: "real", tournaments, series: matches };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toSeries(value: unknown): import("./types").Series[] {
  if (!isRecord(value) || typeof value.steamMatchId !== "string" || !isRecord(value.latest)) return [];
  const latest = value.latest;
  const presentation = isRecord(latest.presentation) ? latest.presentation : {};
  const teams = isRecord(presentation.teams) ? presentation.teams : {};
  const side = (name: "radiant" | "dire", index: 0 | 1) => {
    const team = teams[name];
    if (!isRecord(team) || typeof team.name !== "string") return null;
    return { id: typeof team.externalId === "string" ? team.externalId : `${value.steamMatchId}-${index}`, name: team.name, tag: team.name.slice(0, 3).toUpperCase() };
  };
  const draft = draftSteps(presentation.draft);
  const score = numberPair(latest.radiantScore, latest.direScore);
  const netWorth = numberPair(latest.radiantNetWorth, latest.direNetWorth);
  const seriesScore = isRecord(presentation.seriesWins) ? numberPair(presentation.seriesWins.radiant, presentation.seriesWins.dire) : null;
  const bestOf = presentation.bestOf === 3 || presentation.bestOf === 5 ? presentation.bestOf : null;
  const leagueId = typeof value.leagueId === "number" ? String(value.leagueId) : null;
  return [{ id: value.steamMatchId, status: "LIVE", tournamentId: leagueId, teams: [side("radiant", 0), side("dire", 1)], bestOf, scheduledAt: null, startedAt: null, score: seriesScore, currentMap: 1, mapClockSec: typeof latest.gameTimeSeconds === "number" ? latest.gameTimeSeconds : null, verification: "PROVIDER_REPORTED", sources: [{ provider: "steam", originalId: value.steamMatchId }], review: [], flags: value.dataStatus === "stale" ? ["STALE_LIVE"] : [], maps: [{ number: 1, status: "LIVE", winner: null, durationSec: null, kills: score, netWorthLead: netWorth === null ? null : netWorth[0] - netWorth[1], draft, draftComplete: false, players: null }], streamUrl: null, sidesKnown: true }];
}

function numberPair(left: unknown, right: unknown): [number, number] | null {
  return typeof left === "number" && typeof right === "number" ? [left, right] : null;
}

function draftSteps(value: unknown): import("./types").DraftStep[] | null {
  if (!isRecord(value) || !isRecord(value.scoreboard)) return null;
  const board = value.scoreboard;
  const steps: import("./types").DraftStep[] = [];
  let order = 1;
  for (const action of ["bans", "picks"] as const) for (const side of ["radiant", "dire"] as const) {
    const bySide = board[action];
    const heroes = isRecord(bySide) ? bySide[side] : undefined;
    if (!Array.isArray(heroes)) continue;
    for (const heroId of heroes) if (typeof heroId === "number") steps.push({ order: order++, side: side === "radiant" ? 0 : 1, action: action === "bans" ? "ban" : "pick", heroId, hero: `Héroe #${heroId}` });
  }
  return steps;
}
