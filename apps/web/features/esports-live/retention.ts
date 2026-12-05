// ggcopilot LIVE · retención local y limitada del detalle de una serie.
//
// Problema: el detalle busca la serie en la última lectura de la fuente. Si la persona recarga y la fuente ya no lista
// esa serie (terminó o dejó de aparecer), el detalle diría «no encontrada». Aquí se guarda, en sessionStorage de ESTA
// pestaña, la última lectura de las series que la persona abrió.
//
// Límites:
// - Solo datos de una fuente real (`origin: "real"`): el fixture sintético no necesita retención.
// - Se guardan los campos del modelo de vista y nada más: ni cuentas ni identificadores de la persona.
// - sessionStorage: se borra al cerrar la pestaña. Máximo 5 series. Caduca a los 30 minutos.
// - Al leer se vuelve a validar: forma mínima del objeto y logos por la misma allowlist que usa la vista.
// - Una serie retenida NUNCA se presenta como en vivo: sus mapas LIVE pasan a UNCONFIRMED y se agrega STALE_LIVE.
import { safeTeamLogo } from "./media";
import type { DataOrigin, MapDetail, Series, Team, Tournament } from "./types";

export const RETENTION_KEY = "d2kiro.esports-live.retained.v1";
export const RETENTION_TTL_MS = 30 * 60_000;
export const RETENTION_MAX = 5;
const CLOCK_SKEW_MS = 60_000;

interface Entry {
  id: string;
  savedAtMs: number;
  series: Series;
  tournaments: Tournament[];
}

export interface Retained {
  series: Series;
  tournaments: Tournament[];
  savedAtMs: number;
}

function store(): Storage | null {
  try {
    if (typeof sessionStorage === "undefined") return null;
    return sessionStorage;
  } catch {
    return null;
  }
}

function isEntry(value: unknown, now: number): value is Entry {
  if (typeof value !== "object" || value === null) return false;
  const entry = value as Partial<Entry>;
  if (typeof entry.id !== "string" || typeof entry.savedAtMs !== "number") return false;
  if (entry.savedAtMs > now + CLOCK_SKEW_MS || now - entry.savedAtMs >= RETENTION_TTL_MS) return false;
  return typeof entry.series === "object" && entry.series !== null && Array.isArray(entry.tournaments);
}

function readAll(now: number): Entry[] {
  const storage = store();
  if (!storage) return [];
  try {
    const raw: unknown = JSON.parse(storage.getItem(RETENTION_KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw.filter((value): value is Entry => isEntry(value, now));
  } catch {
    return [];
  }
}

function writeAll(entries: Entry[]): void {
  try {
    store()?.setItem(RETENTION_KEY, JSON.stringify(entries.slice(0, RETENTION_MAX)));
  } catch {
    // Sin almacenamiento (modo privado, cuota): la retención simplemente no existe.
  }
}

/** Guarda la última lectura de una serie real que la persona tiene abierta. Ignora el fixture sintético. */
export function saveRetained(series: Series, tournaments: readonly Tournament[], origin: DataOrigin, now = Date.now()): void {
  if (origin !== "real") return;
  const own = tournaments.filter((tournament) => tournament.id === series.tournamentId);
  const rest = readAll(now).filter((entry) => entry.id !== series.id);
  writeAll([{ id: series.id, savedAtMs: now, series, tournaments: own }, ...rest]);
}

function degradeMap(map: MapDetail): MapDetail {
  if (map.status === "LIVE") return { ...map, status: "UNCONFIRMED" };
  return map;
}

function cleanTeam(team: Team | null): Team | null {
  if (team === null) return null;
  return { ...team, logoUrl: safeTeamLogo(team.logoUrl) };
}

/** Devuelve la serie retenida ya saneada y degradada (nunca en vivo), o null si no existe, caducó o está corrupta. */
export function loadRetained(id: string, now = Date.now()): Retained | null {
  const entry = readAll(now).find((candidate) => candidate.id === id);
  if (!entry) return null;
  const series = entry.series;
  if (series.id !== id || !Array.isArray(series.maps) || !Array.isArray(series.teams) || series.teams.length !== 2 || !Array.isArray(series.flags)) return null;
  const teams: Series["teams"] = [cleanTeam(series.teams[0]), cleanTeam(series.teams[1])];
  const flags = series.status === "LIVE" && !series.flags.includes("STALE_LIVE") ? [...series.flags, "STALE_LIVE" as const] : series.flags;
  return {
    series: { ...series, status: series.status === "LIVE" ? "UNCONFIRMED" : series.status, teams, maps: series.maps.map(degradeMap), flags, streamUrl: null },
    tournaments: entry.tournaments,
    savedAtMs: entry.savedAtMs,
  };
}

export function clearRetained(): void {
  try {
    store()?.removeItem(RETENTION_KEY);
  } catch {
    // nada que limpiar
  }
}

export function retainedAgeMinutes(savedAtMs: number, now = Date.now()): number {
  return Math.max(1, Math.round((now - savedAtMs) / 60_000));
}
