// ggcopilot LIVE · lógica pura sobre el modelo de vista: selección, orden y formato. Sin React, sin red, sin reloj propio.
import { REVIEW_CODE_LABEL } from "./constants";
import type { BestOf, MapDetail, Series, SideIndex, Team, Tournament, Verification } from "./types";

// ---------- Verificación ----------
/** Solo estas dos son «confirmadas». REVIEW y PROVIDER_REPORTED nunca lo son. */
export function isConfirmed(value: Verification): boolean {
  return value === "CROSS_CONFIRMED" || value === "MANUAL_VERIFIED";
}

export function reviewCodeLabel(code: string): string {
  if (code.startsWith("BESTOF_MISMATCH")) return `Formato distinto ${code.slice("BESTOF_MISMATCH".length)}`;
  return REVIEW_CODE_LABEL[code] ?? code;
}

// ---------- Formato ----------
const DAY_FORMAT = new Intl.DateTimeFormat("es", { weekday: "short", day: "2-digit", month: "short", timeZone: "UTC" });
const TIME_FORMAT = new Intl.DateTimeFormat("es", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" });

export function formatDay(iso: string): string {
  return DAY_FORMAT.format(new Date(iso)).replace(".", "");
}

export function formatTime(iso: string): string {
  return `${TIME_FORMAT.format(new Date(iso))} UTC`;
}

export function formatDateTime(iso: string | null, fallback: string): string {
  if (!iso) return fallback;
  return `${formatDay(iso)} · ${formatTime(iso)}`;
}

export function dayKey(iso: string): string {
  return iso.slice(0, 10);
}

/** Reloj de mapa. Negativo = previa a la partida (p. ej. −1:30). */
export function formatClock(sec: number | null): string {
  if (sec === null) return "—";
  if (sec < 0) return `-${formatClock(-sec)}`;
  const minutes = Math.floor(sec / 60);
  const seconds = sec % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function formatBestOf(bestOf: BestOf | null): string {
  if (bestOf === null) return "BO?";
  return `BO${bestOf}`;
}

export function formatNetWorth(value: number): string {
  return `${(value / 1000).toFixed(1)}k`;
}

export function orDash(value: number | null): string {
  if (value === null) return "—";
  return String(value);
}

// ---------- Selectores ----------
function byScheduledAsc(a: Series, b: Series): number {
  return (a.scheduledAt ?? "9999").localeCompare(b.scheduledAt ?? "9999");
}

function byScheduledDesc(a: Series, b: Series): number {
  return byScheduledAsc(b, a);
}

export function teamName(team: Team | null, fallback: string): string {
  if (team === null) return fallback;
  return team.name;
}

export function tournamentName(list: readonly Tournament[], id: string | null): string {
  if (id === null) return "Torneo no informado";
  return list.find((tournament) => tournament.id === id)?.name ?? "Torneo no informado";
}

/** Una serie en vivo solo es «en vivo confirmada» si está verificada y no trae avisos. */
export function liveSeries(all: readonly Series[]): { confirmed: Series[]; unconfirmed: Series[] } {
  const live = all.filter((series) => series.status === "LIVE" && !series.flags.includes("STALE_LIVE")).sort(byScheduledAsc);
  const confirmed = live.filter((series) => isConfirmed(series.verification) && series.flags.length === 0);
  const unconfirmed = live.filter((series) => !confirmed.includes(series));
  return { confirmed, unconfirmed };
}

export function upcomingSeries(all: readonly Series[], tournamentId: string | null): Series[] {
  return all
    .filter((series) => series.status === "SCHEDULED" || series.status === "POSTPONED")
    .filter((series) => tournamentId === null || series.tournamentId === tournamentId)
    .sort(byScheduledAsc);
}

export function groupByDay(list: readonly Series[]): { key: string; items: Series[] }[] {
  const groups = new Map<string, Series[]>();
  for (const series of list) {
    const key = series.scheduledAt ? dayKey(series.scheduledAt) : "sin-fecha";
    groups.set(key, [...(groups.get(key) ?? []), series]);
  }
  return [...groups.entries()].map(([key, items]) => ({ key, items }));
}

/** Resultados: los que están en revisión van aparte y nunca cuentan como resultado firme. */
export function finishedSeries(all: readonly Series[], tournamentId: string | null): { settled: Series[]; disputed: Series[] } {
  const done = all
    .filter((series) => series.status === "FINISHED")
    .filter((series) => tournamentId === null || series.tournamentId === tournamentId)
    .sort(byScheduledDesc);
  return {
    settled: done.filter((series) => series.verification !== "REVIEW"),
    disputed: done.filter((series) => series.verification === "REVIEW"),
  };
}

export interface TournamentSummary {
  tournament: Tournament;
  live: number;
  upcoming: number;
  finished: number;
}

export function tournamentSummaries(all: readonly Series[], tournaments: readonly Tournament[]): TournamentSummary[] {
  return tournaments
    .map((tournament) => {
      const own = all.filter((series) => series.tournamentId === tournament.id);
      return {
        tournament,
        live: own.filter((series) => series.status === "LIVE" && !series.flags.includes("STALE_LIVE")).length,
        upcoming: own.filter((series) => series.status === "SCHEDULED" || series.status === "POSTPONED").length,
        finished: own.filter((series) => series.status === "FINISHED").length,
      };
    })
    .filter((summary) => summary.live + summary.upcoming + summary.finished > 0);
}

/** Valida un filtro de torneo recibido por URL: solo ids que existen; cualquier otra cosa es «todos». */
export function resolveTournamentFilter(value: string | null | undefined, tournaments: readonly Tournament[]): string | null {
  if (!value) return null;
  return tournaments.some((tournament) => tournament.id === value) ? value : null;
}

export interface HeadToHead {
  total: number;
  wins: [number, number];
  meetings: Series[];
}

function winnerOf(series: Series): Team | null {
  const [left, right] = series.score ?? [0, 0];
  if (left === right) return null;
  if (left > right) return series.teams[0];
  return series.teams[1];
}

/** Historial entre dos equipos. Excluye series en REVIEW: no se cuenta un resultado en disputa. */
export function headToHead(all: readonly Series[], a: Team, b: Team, excludeId?: string): HeadToHead {
  const meetings = all
    .filter((series) => series.status === "FINISHED" && series.verification !== "REVIEW" && series.score !== null && series.id !== excludeId)
    .filter((series) => {
      const ids = series.teams.map((team) => team?.id);
      return ids.includes(a.id) && ids.includes(b.id);
    })
    .sort(byScheduledDesc);
  const wins: [number, number] = [0, 0];
  for (const series of meetings) {
    const winner = winnerOf(series);
    if (winner?.id === a.id) wins[0] += 1;
    else if (winner?.id === b.id) wins[1] += 1;
  }
  return { total: meetings.length, wins, meetings };
}

/** Dominios reservados (RFC 2606/6761) y de ejemplo: nunca son destinos reales de transmisión. */
const RESERVED_SUFFIXES = [".invalid", ".example", ".test", ".localhost", ".local"];
const RESERVED_HOSTS = ["example.com", "example.org", "example.net", "localhost"];

export function isReservedHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  if (!host.includes(".") && host !== "localhost") return true;
  return RESERVED_SUFFIXES.some((suffix) => host.endsWith(suffix)) || RESERVED_HOSTS.some((reserved) => host === reserved || host.endsWith(`.${reserved}`));
}

/** Solo https y nunca un dominio reservado. Cualquier otra URL se descarta antes de renderizar un enlace. */
export function safeExternalUrl(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || isReservedHost(parsed.hostname)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function findSeries(all: readonly Series[], id: string): Series | undefined {
  return all.find((series) => series.id === id);
}

export function seriesTitle(series: Series, fallback: string): string {
  return `${teamName(series.teams[0], fallback)} vs ${teamName(series.teams[1], fallback)}`;
}

/** Mapa que se abre por defecto en el detalle: el actual, si no el último terminado, si no el primero. */
export function defaultMapNumber(series: Series): number {
  if (series.currentMap !== null) return series.currentMap;
  const done = series.maps.filter((map) => map.status === "FINISHED");
  return done[done.length - 1]?.number ?? series.maps[0]?.number ?? 1;
}

/** Mapa que resume una tarjeta: el actual o, si no hay, el último reportado. */
export function previewMap(series: Series): MapDetail | undefined {
  return series.maps.find((map) => map.number === series.currentMap) ?? series.maps[series.maps.length - 1];
}

export function picksBySide(map: MapDetail | undefined, side: SideIndex) {
  if (!map || map.draft === null) return [];
  return map.draft.filter((step) => step.side === side && step.action === "pick");
}

export function bansBySide(map: MapDetail | undefined, side: SideIndex) {
  if (!map || map.draft === null) return [];
  return map.draft.filter((step) => step.side === side && step.action === "ban");
}

/** Ancho relativo de la barra de ventaja de oro: 6 % mínimo para que se vea, 100 % a partir de 20k. */
export function leadBarPercent(lead: number): number {
  return Math.min(100, Math.max(6, (Math.abs(lead) / 20_000) * 100));
}
