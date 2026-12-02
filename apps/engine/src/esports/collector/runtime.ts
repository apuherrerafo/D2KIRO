import { db } from "../../db/client";
import { createFetchText, createLeagueDiscovery } from "../discovery";
import { liveCollectorAvailability } from "./availability";
import { createLiveCollector } from "./collector";
import { createLivePersistence } from "./persistence";

const STEAM_LIVE_ENDPOINT = "https://api.steampowered.com/IDOTA2Match_570/GetLiveLeagueGames/v1/";

export interface LiveCollectorRuntime { stop(): void; }

// The engine bootstrap can be invoked more than once by tests or a host reload. Keep the
// background worker process-wide: LiveCollector's poll mutex is intentionally per worker.
let activeRuntime: LiveCollectorRuntime | undefined;

function retentionDays(value: string | undefined): number {
  const parsed = Number(value ?? 14);
  return Number.isSafeInteger(parsed) && parsed >= 1 && parsed <= 365 ? parsed : 14;
}

/** Starts only with an explicit opt-in and a server-side Steam key. No request path or public API can start it. */
export function startLiveCollector(env: Record<string, string | undefined> = process.env): LiveCollectorRuntime | undefined {
  const steamKey = env.STEAM_WEB_API_KEY;
  if (liveCollectorAvailability(env).status !== "ready" || !steamKey) return undefined;
  if (activeRuntime) return activeRuntime;
  const fetchText = createFetchText();
  const query = new URLSearchParams({ key: steamKey });
  const steamUrl = `${STEAM_LIVE_ENDPOINT}?${query}`;
  const discovery = createLeagueDiscovery({ fetchText, nowMs: Date.now });
  const collector = createLiveCollector({
    fetchSteam: () => fetchText(steamUrl, { timeoutMs: 30_000, maxBytes: 8 * 1024 * 1024 }),
    discovery,
    persist: createLivePersistence(db, retentionDays(env.D2KIRO_LIVE_RETENTION_DAYS)),
  });
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = (ms: number) => { timer = setTimeout(() => void run(), ms); timer.unref?.(); };
  let previousCpu = process.cpuUsage();
  const run = async () => {
    const report = await collector.poll();
    // Aggregate-only operational signal: no match, lobby, player, account or credential is logged.
    const cpu = process.cpuUsage(previousCpu);
    previousCpu = process.cpuUsage();
    const memory = process.memoryUsage();
    console.info(`[d2kiro-live] collector=${report.status} pro=${report.professional} pending=${report.pending} next_ms=${report.nextPollMs} rss_bytes=${memory.rss} heap_bytes=${memory.heapUsed} cpu_us=${cpu.user + cpu.system}`);
    if (!stopped) schedule(report.nextPollMs);
  };
  void discovery.start();
  void run();
  activeRuntime = {
    stop: () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      discovery.stop();
      activeRuntime = undefined;
    },
  };
  return activeRuntime;
}
