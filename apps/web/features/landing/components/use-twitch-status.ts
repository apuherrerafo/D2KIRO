"use client";
import { useEffect, useState } from "react";
import type { TwitchStatus } from "./twitch-status";

export function useTwitchStatus(open: boolean): TwitchStatus {
  const [state, setState] = useState<TwitchStatus>("unknown");
  useEffect(() => {
    if (!open) return;
    let disposed = false;
    let controller: AbortController | undefined;
    async function refresh() {
      controller?.abort();
      controller = new AbortController();
      try {
        const response = await fetch("/api/twitch-status", { cache: "no-store", signal: controller.signal });
        const data: unknown = response.ok ? await response.json() : null;
        const value = data && typeof data === "object" && "state" in data ? data.state : null;
        if (!disposed) setState(value === "offline" || value === "excluded" || value === "candidate" ? value : "unknown");
      } catch { if (!disposed && !controller?.signal.aborted) setState("unknown"); }
    }
    void refresh();
    const interval = setInterval(refresh, 30_000);
    return () => { disposed = true; controller?.abort(); clearInterval(interval); setState("unknown"); };
  }, [open]);
  return state;
}
