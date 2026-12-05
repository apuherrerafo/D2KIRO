"use client";
import { useEffect, useState } from "react";
import { parseLiveMatches, UNKNOWN_LIVE_MATCHES, type PublicLiveMatches } from "./public-live-matches";

export function usePublicLiveMatches(open: boolean): PublicLiveMatches {
  const [live, setLive] = useState<PublicLiveMatches>(UNKNOWN_LIVE_MATCHES);
  useEffect(() => {
    if (!open) return;
    let disposed = false;
    let expiry: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | undefined;
    function clear() { if (expiry) clearTimeout(expiry); setLive(UNKNOWN_LIVE_MATCHES); }
    async function refresh() {
      if (document.visibilityState !== "visible") return;
      controller?.abort(); controller = new AbortController();
      try {
        const response = await fetch("/api/local-live", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("live unavailable");
        const next = parseLiveMatches(await response.json(), Date.now());
        if (disposed) return;
        if (expiry) clearTimeout(expiry);
        setLive(next);
        if (next.expiresAt) expiry = setTimeout(clear, Math.max(0, Date.parse(next.expiresAt) - Date.now()));
      } catch (error) {
        if (disposed || (error instanceof DOMException && error.name === "AbortError")) return;
        clear();
      }
    }
    function visibilityChanged() { controller?.abort(); clear(); if (document.visibilityState === "visible") void refresh(); }
    void refresh();
    const interval = setInterval(refresh, 15_000);
    document.addEventListener("visibilitychange", visibilityChanged);
    return () => { disposed = true; controller?.abort(); clearInterval(interval); document.removeEventListener("visibilitychange", visibilityChanged); clear(); };
  }, [open]);
  return live;
}
