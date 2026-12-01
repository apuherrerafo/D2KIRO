import { adaptSteamLiveLeagueGames } from "../adapters";
import type { FetchFailure } from "../discovery";
import { EMPTY_MEMORY, resolveLiveMatches } from "../resolver";
import type { LeagueDiscovery, RefreshReport } from "../discovery";
import type { ResolverOutput } from "../resolver";
import { utcTimestamp } from "../contracts";

export const ACTIVE_POLL_MS = 30_000;
export const IDLE_POLL_MS = 60_000;
export const MAX_FAILURE_BACKOFF_MS = 10 * 60_000;

export type SteamFetchResult = { readonly ok: true; readonly text: string } | { readonly ok: false; readonly code: FetchFailure };
export interface LivePersistence { save(matches: ResolverOutput): Promise<void>; }
export interface LiveCollectorDeps {
  readonly fetchSteam: () => Promise<SteamFetchResult>;
  readonly discovery: Pick<LeagueDiscovery, "refreshIfDue" | "classify">;
  readonly persist: LivePersistence;
  readonly now?: () => Date;
}
export interface CollectorReport {
  readonly status: "ok" | "failed";
  readonly professional: number;
  readonly pending: number;
  readonly excluded: number;
  readonly nextPollMs: number;
  readonly discovery?: RefreshReport;
}

/** One process-wide collector. A missing lobby is never written as a terminal state. */
export class LiveCollector {
  #memory = EMPTY_MEMORY;
  #running: Promise<CollectorReport> | undefined;
  #failures = 0;
  readonly #deps: LiveCollectorDeps;
  constructor(deps: LiveCollectorDeps) { this.#deps = deps; }

  poll(): Promise<CollectorReport> {
    this.#running ??= this.#poll().finally(() => { this.#running = undefined; });
    return this.#running;
  }

  async #poll(): Promise<CollectorReport> {
    const discovery = await this.#deps.discovery.refreshIfDue();
    let raw: SteamFetchResult;
    try { raw = await this.#deps.fetchSteam(); } catch { raw = { ok: false, code: "network" }; }
    if (!raw.ok) return this.#failed();
    const now = this.#deps.now?.() ?? new Date();
    const at = utcTimestamp(now.toISOString().replace(/\.\d+Z$/, "Z"));
    const adapted = adaptSteamLiveLeagueGames(raw.text, at);
    // Invalid provider payload is a failed acquisition, not proof that every prior match ended.
    if (adapted.rejections.some((entry) => entry.path === "$" || entry.code === "missing_games")) return this.#failed();
    const output = resolveLiveMatches({ snapshots: adapted.snapshots, classify: this.#deps.discovery.classify.bind(this.#deps.discovery), pandaScore: null, memory: this.#memory, nowMs: now.getTime() });
    try {
      await this.#deps.persist.save(output);
    } catch {
      // A transient SQLite failure must not poison resolver memory nor stop future polling.
      return this.#failed();
    }
    this.#memory = output.memory;
    this.#failures = 0;
    return { status: "ok", professional: output.professional.length, pending: output.pending.length, excluded: output.excluded.length, nextPollMs: output.professional.length > 0 ? ACTIVE_POLL_MS : IDLE_POLL_MS, discovery };
  }

  #failed(): CollectorReport {
    this.#failures++;
    return { status: "failed", professional: 0, pending: 0, excluded: 0, nextPollMs: Math.min(IDLE_POLL_MS * 2 ** this.#failures, MAX_FAILURE_BACKOFF_MS) };
  }
}

export function createLiveCollector(deps: LiveCollectorDeps): LiveCollector { return new LiveCollector(deps); }
