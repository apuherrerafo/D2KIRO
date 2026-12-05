"use client";
import { useEffect, useState } from "react";
import { parseCalendar, UNAVAILABLE_CALENDAR, type PublicCalendar } from "./public-calendar";

export function usePublicCalendar(open: boolean): PublicCalendar {
  const [calendar, setCalendar] = useState<PublicCalendar>(UNAVAILABLE_CALENDAR);
  useEffect(() => {
    if (!open) return;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | undefined;
    async function refresh() {
      if (document.visibilityState !== "visible") return;
      controller?.abort(); controller = new AbortController();
      try {
        const response = await fetch("/api/local-calendar", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("calendar unavailable");
        const next = parseCalendar(await response.json(), Date.now());
        if (disposed) return;
        if (timer) clearTimeout(timer);
        setCalendar(next);
        if (next.acquiredAt) {
          const deadline = Math.min(Date.parse(next.acquiredAt) + 600_000, ...next.matches.map(match => Date.parse(match.startsAt)));
          timer = setTimeout(() => setCalendar(UNAVAILABLE_CALENDAR), Math.max(0, deadline - Date.now()));
        }
      } catch (error) {
        if (disposed || (error instanceof DOMException && error.name === "AbortError")) return;
        if (timer) clearTimeout(timer);
        setCalendar(UNAVAILABLE_CALENDAR);
      }
    }
    function visibilityChanged() {
      controller?.abort(); if (timer) clearTimeout(timer); setCalendar(UNAVAILABLE_CALENDAR);
      if (document.visibilityState === "visible") void refresh();
    }
    void refresh();
    const interval = setInterval(refresh, 30_000);
    document.addEventListener("visibilitychange", visibilityChanged);
    return () => { disposed = true; controller?.abort(); clearInterval(interval); if (timer) clearTimeout(timer); document.removeEventListener("visibilitychange", visibilityChanged); };
  }, [open]);
  return calendar;
}
