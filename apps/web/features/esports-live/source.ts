// D2KIRO LIVE · de dónde salen los datos.
//
// Las rutas LIVE solicitan siempre la proyección autenticada del collector. Los fixtures solo existen para pruebas
// aisladas de componentes; una respuesta real vacía se conserva vacía y una fuente operativamente no disponible
// se muestra como tal.
import { SYNTHETIC_SNAPSHOT } from "./fixtures";
import type { DraftStep, LiveSnapshot, LiveSourceKind, MapDetail, PlayerLine, Series, SideIndex, SyntheticMode, Tournament } from "./types";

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

export class LiveSourceUnavailableError extends Error {
  constructor() {
    super("live_source_unavailable");
    this.name = "LiveSourceUnavailableError";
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
  if (payload.status === "unavailable") throw new LiveSourceUnavailableError();
  const matches = payload.matches.flatMap(toSeries);
  return { generatedAt: new Date().toISOString(), origin: "real", tournaments: tournamentsOf(payload.matches), series: matches };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toSeries(value: unknown): Series[] {
  if (!isRecord(value) || typeof value.steamMatchId !== "string" || !isRecord(value.latest)) return [];
  const latest = value.latest;
  const presentation = isRecord(latest.presentation) ? latest.presentation : {};
  const teams = isRecord(presentation.teams) ? presentation.teams : {};
  const side = (name: "radiant" | "dire", index: 0 | 1) => {
    const team = teams[name];
    if (!isRecord(team) || typeof team.name !== "string") return null;
    return { id: typeof team.externalId === "string" ? team.externalId : `${value.steamMatchId}-${index}`, name: team.name, tag: "" };
  };
  const kills = numberPair(latest.radiantScore, latest.direScore);
  const netWorth = numberPair(latest.radiantNetWorth, latest.direNetWorth);
  const seriesScore = isRecord(presentation.seriesWins) ? numberPair(presentation.seriesWins.radiant, presentation.seriesWins.dire) : null;
  const bestOf = presentation.bestOf === 3 || presentation.bestOf === 5 ? presentation.bestOf : null;
  const draft = draftOf(presentation.draft);
  const players = playersOf(latest.players);
  const status = value.dataStatus === "stale" ? "UNCONFIRMED" : "LIVE";
  const map: MapDetail = {
    number: 1,
    numberKnown: false,
    status,
    winner: null,
    durationSec: typeof latest.gameTimeSeconds === "number" ? latest.gameTimeSeconds : null,
    kills,
    netWorthLead: netWorth === null ? null : netWorth[0] - netWorth[1],
    draft,
    draftComplete: draftComplete(draft),
    players,
  };
  const flags: Series["flags"] = value.dataStatus === "stale" ? ["STALE_LIVE", "MAP_INDEX_UNKNOWN"] : ["MAP_INDEX_UNKNOWN"];
  if (side("radiant", 0) === null || side("dire", 1) === null) flags.push("TEAMS_MISSING");
  return [{ id: value.steamMatchId, status: "LIVE", tournamentId: tournamentIdOf(value.leagueId), teams: [side("radiant", 0), side("dire", 1)], bestOf, scheduledAt: null, startedAt: typeof value.firstObservedAt === "string" ? value.firstObservedAt : null, score: seriesScore, currentMap: 1, mapClockSec: map.durationSec, verification: "PROVIDER_REPORTED", sources: [{ provider: "steam", originalId: value.steamMatchId }], review: [], flags, maps: [map], streamUrl: null, sidesKnown: true }];
}

function tournamentIdOf(value: unknown): string | null {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) return null;
  return `steam-league-${value}`;
}

function tournamentsOf(matches: unknown[]): Tournament[] {
  const tournaments = new Map<string, Tournament>();
  for (const match of matches) {
    if (!isRecord(match)) continue;
    const id = tournamentIdOf(match.leagueId);
    if (id !== null) tournaments.set(id, { id, name: `Liga de Valve #${match.leagueId}` });
  }
  return [...tournaments.values()];
}

function draftOf(value: unknown): DraftStep[] | null {
  if (!isRecord(value)) return null;
  const picks = isRecord(value.picks) ? value.picks : {};
  const bans = isRecord(value.bans) ? value.bans : {};
  const steps = [
    ...stepsOf(picks.radiant, 0, "pick"),
    ...stepsOf(picks.dire, 1, "pick"),
    ...stepsOf(bans.radiant, 0, "ban"),
    ...stepsOf(bans.dire, 1, "ban"),
  ];
  return steps.length === 0 ? null : steps;
}

function stepsOf(value: unknown, side: SideIndex, action: DraftStep["action"]): DraftStep[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((heroId): DraftStep[] => {
    if (typeof heroId !== "number" || !Number.isSafeInteger(heroId) || heroId <= 0) return [];
    return [{ order: null, side, action, hero: `Héroe #${heroId}`, heroId }];
  });
}

function draftComplete(draft: DraftStep[] | null): boolean {
  if (draft === null) return false;
  return [0, 1].every((side) => draft.filter((step) => step.side === side && step.action === "pick").length === 5);
}

function playersOf(value: unknown): PlayerLine[] | null {
  if (!Array.isArray(value)) return null;
  const players = value.flatMap((entry): PlayerLine[] => {
    if (!isRecord(entry) || (entry.side !== "radiant" && entry.side !== "dire")) return [];
    const side: SideIndex = entry.side === "radiant" ? 0 : 1;
    const slot = typeof entry.playerSlot === "number" && Number.isSafeInteger(entry.playerSlot) ? entry.playerSlot : null;
    const heroId = numberOrNull(entry.heroId);
    return [{
      side,
      player: slot === null ? "Jugador no informado" : `Jugador · slot ${slot}`,
      hero: heroId === null ? "Héroe no informado" : `Héroe #${heroId}`,
      heroId,
      kills: numberOrNull(entry.kills), deaths: numberOrNull(entry.deaths), assists: numberOrNull(entry.assists),
      gpm: numberOrNull(entry.goldPerMin), xpm: numberOrNull(entry.xpPerMin), netWorth: numberOrNull(entry.netWorth),
    }];
  });
  return players.length === 0 ? null : players;
}

function numberOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function numberPair(left: unknown, right: unknown): [number, number] | null {
  return typeof left === "number" && typeof right === "number" ? [left, right] : null;
}
