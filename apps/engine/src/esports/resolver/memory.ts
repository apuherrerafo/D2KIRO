// Memoria de continuidad entre lecturas, SOLO en memoria del proceso. Guarda, por partida profesional ya vista, su
// plantel como AccountId opaco: sirve para reconocer que un mapa nuevo (siguiente mapa o remake) es la continuación
// de una partida ya vinculada. Se compara con `equals`; no hace falta `reveal()` y nunca se serializa ni se publica.
import type { AccountId, LeagueId, LiveSnapshot, PandaScoreId, SteamId } from "../contracts";
import { normalizeTeamName } from "./names";

export interface TrackedMatch {
  readonly steamMatchId: SteamId;
  readonly leagueId: LeagueId;
  readonly teamKey: string;
  readonly roster: readonly AccountId[];
  // Victorias de serie POR EQUIPO (nombre normalizado): un 1-0 y un 0-1 suman igual pero no son la misma serie.
  readonly teamWins?: Readonly<Record<string, number>>;
  readonly bestOf?: 3 | 5;
  readonly linkedSeriesId?: PandaScoreId;
  readonly lastSeenMs: number;
}

export type ResolutionMemory = readonly TrackedMatch[];
// Hasta dos sustituciones sobre diez jugadores: con menos cuentas conocidas en común (por ejemplo, el resto oculto) no hay
// evidencia suficiente de que sea el mismo plantel y no se hereda ningún vínculo.
export const MIN_COMMON_PLAYERS = 8;
export const EMPTY_MEMORY: ResolutionMemory = [];
// Una partida que no vuelve a aparecer en este tiempo se olvida (una serie larga dura horas).
export const MEMORY_TTL_MS = 6 * 60 * 60 * 1000;

// Clave de la pareja de equipos sin importar el lado. undefined si falta o se repite algún nombre.
export function teamKeyOf(snapshot: LiveSnapshot): string | undefined {
  const radiant = normalizeTeamName(snapshot.teams?.radiant?.name);
  const dire = normalizeTeamName(snapshot.teams?.dire?.name);
  if (radiant === undefined || dire === undefined || radiant === dire) return undefined;
  return [radiant, dire].sort().join("|");
}

// Cuentas DISTINTAS: una misma cuenta repetida (dato hostil o duplicado) no cuenta como varios jugadores.
export function distinctAccounts(accounts: readonly AccountId[]): AccountId[] {
  const distinct: AccountId[] = [];
  for (const account of accounts) {
    if (!distinct.some((other) => account.equals(other))) distinct.push(account);
  }
  return distinct;
}

export function rosterOf(snapshot: LiveSnapshot): AccountId[] {
  const roster: AccountId[] = [];
  for (const participant of snapshot.participants ?? []) {
    if (participant.accountId !== undefined) roster.push(participant.accountId);
  }
  return distinctAccounts(roster);
}

// Victorias de serie por equipo, independientes del lado en que juegue cada uno. undefined sin marcador o sin nombres.
export function teamWinsOf(snapshot: LiveSnapshot): Readonly<Record<string, number>> | undefined {
  const wins = snapshot.seriesWins;
  const radiant = normalizeTeamName(snapshot.teams?.radiant?.name);
  const dire = normalizeTeamName(snapshot.teams?.dire?.name);
  if (wins?.radiant === undefined || wins.dire === undefined || radiant === undefined || dire === undefined || radiant === dire) return undefined;
  return { [radiant]: wins.radiant, [dire]: wins.dire };
}

// El marcador de la partida actual sigue al de la predecesora: igual (remake) o un mapa más para UN equipo (siguiente
// mapa). Cualquier otra diferencia, incluido el mismo total con otro equipo por delante, no es continuidad.
function followsScore(previous: Readonly<Record<string, number>>, current: Readonly<Record<string, number>>): boolean {
  const teams = Object.keys(current);
  if (teams.length !== 2 || teams.some((team) => previous[team] === undefined)) return false;
  const deltas = teams.map((team) => current[team]! - previous[team]!);
  return deltas.every((delta) => delta === 0 || delta === 1) && deltas[0]! + deltas[1]! <= 1;
}

// Cuántos jugadores del plantel actual estaban en el anterior. Se admiten sustituciones.
export function rosterOverlap(current: readonly AccountId[], previous: readonly AccountId[]): number {
  const left = distinctAccounts(current);
  const right = distinctAccounts(previous);
  return left.filter((account) => right.some((other) => account.equals(other))).length;
}

export function sameRoster(current: readonly AccountId[], previous: readonly AccountId[]): number | undefined {
  const overlap = rosterOverlap(current, previous);
  const largest = Math.max(distinctAccounts(current).length, distinctAccounts(previous).length);
  return overlap >= MIN_COMMON_PLAYERS && overlap >= Math.ceil(largest * 0.8) ? overlap : undefined;
}

export interface Continuation {
  readonly seriesId: PandaScoreId;
  readonly overlap: number;
}

// Predecesoras vinculadas de esta partida: la misma liga y pareja de equipos, el plantel casi igual, la partida
// anterior ya no aparece en esta lectura y la serie avanza coherentemente (mismo marcador = remake; un mapa más =
// siguiente mapa). Devuelve una por serie distinta; si hay más de una el resolver no hereda nada.
export function continuationsOf(snapshot: LiveSnapshot, memory: ResolutionMemory, present: ReadonlySet<string>, nowMs: number): Continuation[] {
  const teamKey = teamKeyOf(snapshot);
  if (teamKey === undefined || snapshot.leagueId === undefined) return [];
  const roster = rosterOf(snapshot);
  const wins = teamWinsOf(snapshot);
  const found = new Map<PandaScoreId, number>();
  for (const tracked of memory) {
    // Una partida que no se ve hace más de MEMORY_TTL_MS ya no es una predecesora: aunque nextMemory aún no la haya descartado.
    if (nowMs - tracked.lastSeenMs > MEMORY_TTL_MS) continue;
    if (tracked.linkedSeriesId === undefined || present.has(tracked.steamMatchId) || tracked.leagueId !== snapshot.leagueId || tracked.teamKey !== teamKey) continue;
    if (tracked.bestOf !== undefined && snapshot.bestOf !== undefined && tracked.bestOf !== snapshot.bestOf) continue;
    if (wins === undefined || tracked.teamWins === undefined || !followsScore(tracked.teamWins, wins)) continue;
    const overlap = sameRoster(roster, tracked.roster);
    if (overlap !== undefined) found.set(tracked.linkedSeriesId, Math.max(found.get(tracked.linkedSeriesId) ?? 0, overlap));
  }
  return [...found].map(([seriesId, overlap]) => ({ seriesId, overlap }));
}

export function nextMemory(
  previous: ResolutionMemory,
  tracked: readonly TrackedMatch[],
  nowMs: number,
): ResolutionMemory {
  const current = new Set(tracked.map((entry) => entry.steamMatchId as string));
  const kept = previous.filter((entry) => !current.has(entry.steamMatchId) && nowMs - entry.lastSeenMs <= MEMORY_TTL_MS);
  return [...kept, ...tracked];
}
