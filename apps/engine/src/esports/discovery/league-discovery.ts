// Descubrimiento automático de ligas: UN servicio por proceso (nunca por usuario) que mantiene en memoria el catálogo
// de Valve y el de OpenDota, los refresca con cadencia configurable y degrada con seguridad. Sin listas manuales: lo
// que cambia en las fuentes cambia aquí sin intervención. Reloj, red y temporizador se inyectan.
import { adaptOpenDotaLeagues } from "../adapters/opendota-leagues";
import { adaptValveLeagueInfoList } from "../adapters/valve-leagues";
import { utcTimestamp } from "../contracts";
import type { LeagueId, LeagueVerdict, OpenDotaLeague, ValveLeague } from "../contracts";
import { classifyLeague, PROFESSIONAL_MIN_TIER } from "./classify";
import type { FetchFailure, FetchText } from "./fetch";

// Endpoint de dota2.com sin documentación pública: puede cambiar. Si cambia o falla, el servicio degrada (ver abajo).
export const VALVE_LEAGUES_URL = "https://www.dota2.com/webapi/IDOTA2League/GetLeagueInfoList/v001";
export const OPENDOTA_LEAGUES_URL = "https://api.opendota.com/api/leagues";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
// Valve sirve el catálogo con cache de 5 minutos: refrescar más seguido sólo gasta cuota.
export const MIN_VALVE_INTERVAL_MS = 5 * MINUTE;
export const MIN_OPENDOTA_INTERVAL_MS = HOUR;
const MAX_BACKOFF_MS = HOUR;
const VALVE_MAX_BYTES = 16 * 1024 * 1024;
const OPENDOTA_MAX_BYTES = 8 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 30_000;
// Una respuesta con más de esta fracción de entradas rechazadas se considera de otra forma y se descarta entera.
const MAX_REJECTED_FRACTION = 0.05;
// Un catálogo que encoge a menos de esta fracción del anterior es sospechoso.
const MIN_RETAINED_FRACTION = 0.5;

export interface DiscoveryOptions {
  readonly fetchText: FetchText;
  readonly nowMs: () => number;
  readonly valveIntervalMs?: number;
  readonly openDotaIntervalMs?: number;
  // Pasada esta edad Valve deja de ser usable y la clasificación cae a OpenDota.
  readonly valveMaxAgeMs?: number;
  readonly openDotaMaxAgeMs?: number;
  readonly tickMs?: number;
  // Cantidad mínima de ligas para aceptar un catálogo (real: miles). Configurable para pruebas.
  readonly minEntries?: number;
  readonly setTimer?: (callback: () => void, ms: number) => () => void;
}

export type SourceFailure = FetchFailure | "invalid_response" | "implausible_catalog" | "catalog_shrunk";
export type SourceReport = "updated" | "not_due" | { readonly failed: SourceFailure };

export interface RefreshReport {
  readonly valve: SourceReport;
  readonly openDota: SourceReport;
  // Ligas que pasaron a ser profesionales según Valve desde el catálogo anterior. Vacío en la primera carga.
  readonly newProfessional: readonly LeagueId[];
  // Ligas con Valve y OpenDota en desacuerdo (quedan pendientes de clasificación).
  readonly discrepancies: number;
}

export interface SourceStatus {
  readonly loaded: boolean;
  readonly usable: boolean;
  readonly leagues: number;
  readonly ageMs?: number;
  readonly consecutiveFailures: number;
  readonly lastFailure?: SourceFailure;
}

interface SourceState<T> {
  catalog: ReadonlyMap<LeagueId, T> | null;
  loadedAtMs: number | undefined;
  nextDueMs: number;
  failures: number;
  lastFailure: SourceFailure | undefined;
}

function freshState<T>(): SourceState<T> {
  return { catalog: null, loadedAtMs: undefined, nextDueMs: 0, failures: 0, lastFailure: undefined };
}

export class LeagueDiscovery {
  readonly #options: DiscoveryOptions;
  readonly #valveInterval: number;
  readonly #openDotaInterval: number;
  readonly #valveMaxAge: number;
  readonly #openDotaMaxAge: number;
  readonly #minEntries: number;
  readonly #valve = freshState<ValveLeague>();
  readonly #openDota = freshState<OpenDotaLeague>();
  #running: Promise<RefreshReport> | undefined;
  #cancelTimer: (() => void) | undefined;

  constructor(options: DiscoveryOptions) {
    this.#options = options;
    this.#valveInterval = Math.max(options.valveIntervalMs ?? 15 * MINUTE, MIN_VALVE_INTERVAL_MS);
    this.#openDotaInterval = Math.max(options.openDotaIntervalMs ?? 6 * HOUR, MIN_OPENDOTA_INTERVAL_MS);
    this.#valveMaxAge = options.valveMaxAgeMs ?? 2 * HOUR;
    this.#openDotaMaxAge = options.openDotaMaxAgeMs ?? 24 * HOUR;
    this.#minEntries = options.minEntries ?? 500;
  }

  // Sólo consulta lo que ya venció; llamarlo de más no genera tráfico. Una corrida a la vez.
  refreshIfDue(): Promise<RefreshReport> {
    this.#running ??= this.#refresh().finally(() => {
      this.#running = undefined;
    });
    return this.#running;
  }

  start(): Promise<RefreshReport> {
    if (this.#cancelTimer === undefined) {
      const setTimer = this.#options.setTimer ?? defaultTimer;
      this.#cancelTimer = setTimer(() => void this.refreshIfDue(), this.#options.tickMs ?? MINUTE);
    }
    return this.refreshIfDue();
  }

  stop(): void {
    this.#cancelTimer?.();
    this.#cancelTimer = undefined;
  }

  // Sin red: lee la memoria. Se puede llamar por partida, por usuario o por mensaje sin costo.
  classify(id: LeagueId): LeagueVerdict {
    return classifyLeague(id, { valve: this.#usable(this.#valve, this.#valveMaxAge), openDota: this.#usable(this.#openDota, this.#openDotaMaxAge) });
  }

  status(): { valve: SourceStatus; openDota: SourceStatus } {
    return { valve: this.#statusOf(this.#valve, this.#valveMaxAge), openDota: this.#statusOf(this.#openDota, this.#openDotaMaxAge) };
  }

  #usable<T>(state: SourceState<T>, maxAgeMs: number): ReadonlyMap<LeagueId, T> | null {
    if (state.catalog === null || state.loadedAtMs === undefined) return null;
    return this.#options.nowMs() - state.loadedAtMs <= maxAgeMs ? state.catalog : null;
  }

  #statusOf<T>(state: SourceState<T>, maxAgeMs: number): SourceStatus {
    const age = state.loadedAtMs === undefined ? undefined : this.#options.nowMs() - state.loadedAtMs;
    return {
      loaded: state.catalog !== null,
      usable: this.#usable(state, maxAgeMs) !== null,
      leagues: state.catalog?.size ?? 0,
      ...(age === undefined ? {} : { ageMs: age }),
      consecutiveFailures: state.failures,
      ...(state.lastFailure === undefined ? {} : { lastFailure: state.lastFailure }),
    };
  }

  #fail<T>(state: SourceState<T>, floorMs: number, code: SourceFailure): SourceReport {
    state.failures += 1;
    state.lastFailure = code;
    // Espera creciente desde el piso de la fuente (Valve 5 min, OpenDota 1 h) hasta 1 h: nunca se martillea una fuente
    // caída y se reintenta antes que el intervalo normal. El catálogo anterior sigue sirviendo hasta que venza.
    state.nextDueMs = this.#options.nowMs() + Math.min(floorMs * 2 ** state.failures, MAX_BACKOFF_MS);
    return { failed: code };
  }

  #succeed<T>(state: SourceState<T>, interval: number, catalog: ReadonlyMap<LeagueId, T>): SourceReport {
    state.catalog = catalog;
    state.loadedAtMs = this.#options.nowMs();
    state.nextDueMs = state.loadedAtMs + interval;
    state.failures = 0;
    state.lastFailure = undefined;
    return "updated";
  }

  // Valida la forma completa antes de reemplazar el catálogo bueno: un catálogo roto no pisa uno sano.
  #plausible(received: number, accepted: number, rejected: number, previous: number | undefined): SourceFailure | undefined {
    // Sin entradas pero con rechazos: ni siquiera tenía la forma esperada (HTML, JSON truncado, otra estructura).
    if (received === 0 && rejected > 0) return "invalid_response";
    if (received - accepted > received * MAX_REJECTED_FRACTION) return "invalid_response";
    if (accepted < this.#minEntries) return "implausible_catalog";
    if (previous !== undefined && accepted < previous * MIN_RETAINED_FRACTION) return "catalog_shrunk";
    return undefined;
  }

  async #refreshValve(): Promise<{ report: SourceReport; newProfessional: LeagueId[] }> {
    const state = this.#valve;
    if (this.#options.nowMs() < state.nextDueMs) return { report: "not_due", newProfessional: [] };
    const outcome = await this.#options.fetchText(VALVE_LEAGUES_URL, { timeoutMs: REQUEST_TIMEOUT_MS, maxBytes: VALVE_MAX_BYTES });
    if (!outcome.ok) return { report: this.#fail(state, MIN_VALVE_INTERVAL_MS, outcome.code), newProfessional: [] };
    const adapted = adaptValveLeagueInfoList(outcome.text, utcTimestamp(new Date(this.#options.nowMs()).toISOString().replace(/\.\d+Z$/, "Z")));
    const problem = this.#plausible(adapted.received, adapted.leagues.length, adapted.rejections.length, state.catalog?.size);
    if (problem !== undefined) return { report: this.#fail(state, MIN_VALVE_INTERVAL_MS, problem), newProfessional: [] };
    const next = new Map(adapted.leagues.map((league) => [league.leagueId, league]));
    const previous = state.catalog;
    const newProfessional: LeagueId[] = [];
    if (previous !== null) {
      const openDota = this.#usable(this.#openDota, this.#openDotaMaxAge);
      for (const league of next.values()) {
        const wasProfessional = (previous.get(league.leagueId)?.tier ?? 0) >= PROFESSIONAL_MIN_TIER;
        // Sólo se anuncia lo que classify() también daría por profesional: una discrepancia con OpenDota queda pendiente.
        if (!wasProfessional && classifyLeague(league.leagueId, { valve: next, openDota }).classification === "professional") newProfessional.push(league.leagueId);
      }
    }
    return { report: this.#succeed(state, this.#valveInterval, next), newProfessional };
  }

  async #refreshOpenDota(): Promise<SourceReport> {
    const state = this.#openDota;
    if (this.#options.nowMs() < state.nextDueMs) return "not_due";
    const outcome = await this.#options.fetchText(OPENDOTA_LEAGUES_URL, { timeoutMs: REQUEST_TIMEOUT_MS, maxBytes: OPENDOTA_MAX_BYTES });
    if (!outcome.ok) return this.#fail(state, MIN_OPENDOTA_INTERVAL_MS, outcome.code);
    const adapted = adaptOpenDotaLeagues(outcome.text, utcTimestamp(new Date(this.#options.nowMs()).toISOString().replace(/\.\d+Z$/, "Z")));
    const problem = this.#plausible(adapted.received, adapted.leagues.length, adapted.rejections.length, state.catalog?.size);
    if (problem !== undefined) return this.#fail(state, MIN_OPENDOTA_INTERVAL_MS, problem);
    return this.#succeed(state, this.#openDotaInterval, new Map(adapted.leagues.map((league) => [league.leagueId, league])));
  }

  async #refresh(): Promise<RefreshReport> {
    const [valve, openDota] = await Promise.all([this.#refreshValve(), this.#refreshOpenDota()]);
    return { valve: valve.report, openDota, newProfessional: valve.newProfessional, discrepancies: this.#countDiscrepancies() };
  }

  #countDiscrepancies(): number {
    // Sólo cuentan los catálogos usables: con Valve vencido classify() ya no produce discrepancias.
    const valve = this.#usable(this.#valve, this.#valveMaxAge);
    const openDota = this.#usable(this.#openDota, this.#openDotaMaxAge);
    if (valve === null || openDota === null) return 0;
    let total = 0;
    for (const id of valve.keys()) {
      if (openDota.has(id) && classifyLeague(id, { valve, openDota }).basis === "discrepancy") total += 1;
    }
    return total;
  }
}

function defaultTimer(callback: () => void, ms: number): () => void {
  const handle = setInterval(callback, ms);
  handle.unref?.();
  return () => clearInterval(handle);
}

export function createLeagueDiscovery(options: DiscoveryOptions): LeagueDiscovery {
  return new LeagueDiscovery(options);
}
