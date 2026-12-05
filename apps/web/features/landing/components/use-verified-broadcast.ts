"use client";
import { useEffect, useState } from "react";
import { UNKNOWN_BROADCAST, type BroadcastChannel, type BroadcastChoices } from "./verified-broadcast";

export function useVerifiedBroadcast(open: boolean): BroadcastChoices {
  const [state, setState] = useState<BroadcastChoices>(UNKNOWN_BROADCAST);
  useEffect(() => {
    if (!open) return;
    let disposed = false;
    let expiry: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | undefined;
    function clear() { if (expiry) clearTimeout(expiry); setState(UNKNOWN_BROADCAST); }
    async function refresh() {
      if (document.visibilityState !== "visible") return;
      controller?.abort(); controller = new AbortController();
      try {
        const response = await fetch("/api/local-broadcast", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("broadcast unavailable");
        const data: unknown = await response.json();
        if (disposed) return;
        if (!data || typeof data !== "object" || Array.isArray(data)) { clear(); return; }
        const value = data as Record<string, unknown>;
        if ((value.state !== "verified" && value.state !== "reported") || !Array.isArray(value.channels) || value.channels.length < 1 || value.channels.length > 5) { clear(); return; }
        const channels: BroadcastChannel[] = [];
        const seen = new Set<string>();
        for (const item of value.channels) {
          if (!item || typeof item !== "object" || Array.isArray(item)) { clear(); return; }
          const entry = item as Record<string, unknown>;
          const deadline = typeof entry.expiresAt === "string" ? Date.parse(entry.expiresAt) : NaN;
          const matchDeadline = typeof entry.matchExpiresAt === "string" ? Date.parse(entry.matchExpiresAt) : deadline;
          const teams = entry.teams;
          if (value.state === "reported" && (teams !== null || entry.seriesId !== null)) { clear(); return; }
          if (typeof entry.channel !== "string" || !/^[a-z0-9_]{4,25}$/.test(entry.channel) || seen.has(entry.channel) || typeof entry.tournament !== "string" || !entry.tournament.trim() || entry.tournament.length > 100 || !(entry.seriesId === null || (typeof entry.seriesId === "string" && /^[1-9]\d{0,19}$/.test(entry.seriesId))) || !(teams === null || (Array.isArray(teams) && teams.length === 2 && teams.every(x => typeof x === "string" && x.length > 0 && x.length <= 100))) || (teams === null) !== (entry.seriesId === null) || !Number.isFinite(deadline) || deadline <= Date.now() || deadline > Date.now() + 120_000 || !Number.isFinite(matchDeadline) || matchDeadline > deadline || (teams !== null && matchDeadline <= Date.now())) { clear(); return; }
          seen.add(entry.channel);
          channels.push({ channel: entry.channel, tournament: entry.tournament, seriesId: entry.seriesId, teams: teams === null ? null : [teams[0], teams[1]], expiresAt: entry.expiresAt as string, ...(teams !== null ? { matchExpiresAt: new Date(matchDeadline).toISOString() } : {}) });
        }
        if (expiry) clearTimeout(expiry);
        setState({ state: value.state as "verified" | "reported", channels });
        const deadline = Math.min(...channels.flatMap(item => [Date.parse(item.expiresAt), ...(item.matchExpiresAt ? [Date.parse(item.matchExpiresAt)] : [])]));
        expiry = setTimeout(() => {
          setState(current => {
            if (current.state === "unknown") return current;
            const remaining = current.channels.filter(item => Date.parse(item.expiresAt) > Date.now()).map(item => item.matchExpiresAt && Date.parse(item.matchExpiresAt) <= Date.now() ? { ...item, teams: null, seriesId: null, matchExpiresAt: undefined } : item);
            return remaining.length ? { state: current.state, channels: remaining } : UNKNOWN_BROADCAST;
          });
          void refresh();
        }, Math.max(0, deadline - Date.now()));
      } catch (error) { if (!disposed && !(error instanceof DOMException && error.name === "AbortError")) clear(); }
    }
    function visibilityChanged() { controller?.abort(); clear(); if (document.visibilityState === "visible") void refresh(); }
    void refresh();
    const timer = setInterval(refresh, 10_000);
    document.addEventListener("visibilitychange", visibilityChanged);
    return () => { disposed = true; controller?.abort(); clearInterval(timer); if (expiry) clearTimeout(expiry); document.removeEventListener("visibilitychange", visibilityChanged); };
  }, [open]);
  return state;
}
