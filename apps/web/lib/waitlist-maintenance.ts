import { purgeAbandonedWaitlistEntries, waitlistFilePath } from "./waitlist-store";

const INTERVAL_MS = 6 * 60 * 60 * 1000;

/** Opt-in only: the file store requires exactly one web process sharing this file. */
export function startWaitlistMaintenance(env: Record<string, string | undefined> = process.env): (() => void) | null {
  if (env.WAITLIST_MAINTENANCE !== "on") return null;
  const path = waitlistFilePath(env);
  if (path === null) return null;
  const run = () => {
    try { purgeAbandonedWaitlistEntries(path, Date.now()); }
    catch { console.error("[waitlist] maintenance failed"); }
  };
  run();
  const timer = setInterval(run, INTERVAL_MS);
  timer.unref?.();
  return () => clearInterval(timer);
}
