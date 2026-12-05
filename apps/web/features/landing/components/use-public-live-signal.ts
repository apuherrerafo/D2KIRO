"use client";

import { useEffect, useState } from "react";
import { parseLiveSignal, UNKNOWN_SIGNAL, type PublicLiveSignal } from "./public-live-signal";

export function usePublicLiveSignal(): PublicLiveSignal {
  const [signal, setSignal] = useState<PublicLiveSignal>(UNKNOWN_SIGNAL);
  useEffect(() => {
    let disposed = false;
    let expiry: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | undefined;
    async function refresh() {
      if (document.visibilityState !== "visible") return;
      controller?.abort();
      controller = new AbortController();
      try {
        const response = await fetch("/api/live-signal", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("signal unavailable");
        const next = parseLiveSignal(await response.json(), Date.now());
        if (disposed) return;
        if (expiry) clearTimeout(expiry);
        setSignal(next);
        if (next.expiresAt) expiry = setTimeout(() => setSignal(UNKNOWN_SIGNAL), Math.max(0, Date.parse(next.expiresAt) - Date.now()));
      } catch (error) {
        if (disposed || (error instanceof DOMException && error.name === "AbortError")) return;
        if (expiry) clearTimeout(expiry);
        setSignal(UNKNOWN_SIGNAL);
      }
    }
    function visibilityChanged() {
      controller?.abort();
      if (expiry) clearTimeout(expiry);
      setSignal(UNKNOWN_SIGNAL);
      if (document.visibilityState === "visible") void refresh();
    }
    void refresh();
    const interval = setInterval(refresh, 30_000);
    document.addEventListener("visibilitychange", visibilityChanged);
    return () => { disposed = true; controller?.abort(); clearInterval(interval); if (expiry) clearTimeout(expiry); document.removeEventListener("visibilitychange", visibilityChanged); };
  }, []);
  return signal;
}
