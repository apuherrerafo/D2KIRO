// ggcopilot LIVE · estado de carga de la vista. Un solo hook para listado y detalle: carga, error con reintento, datos
// antiguos (la última lectura correcta tras un refresco fallido) y fuente no disponible. Ningún estado silencioso.
"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { formatDateTime } from "./selectors";
import { loadRealSnapshot, loadSyntheticSnapshot, REAL_MAX_AGE_MS } from "./source";
import type { LiveLoadState, LiveSnapshot, LiveSourceKind, MapDetail, SyntheticMode } from "./types";

export type SnapshotLoader = (mode: SyntheticMode) => Promise<LiveSnapshot>;

export interface LiveSnapshotHandle {
  state: LiveLoadState;
  retry: () => void;
}

const REAL_REFRESH_MS = 30_000;

/** `stale`: la demostración entrega la lectura correcta y luego simula que el refresco falla. */
export function useLiveSnapshot(source: LiveSourceKind, mode: SyntheticMode, loader: SnapshotLoader = loadSyntheticSnapshot): LiveSnapshotHandle {
  const [state, setState] = useState<LiveLoadState>(initialState(source));
  const [attempt, setAttempt] = useState(0);
  const attempts = useRef(0);
  const lastReady = useRef<LiveSnapshot | null>(null);

  useEffect(() => {
    if (source === "real-unavailable") return;
    let cancelled = false;
    async function run() {
      attempts.current += 1;
      try {
        const data = source === "real" ? await loadRealSnapshot() : await loader(mode === "stale" ? "ok" : mode);
        if (cancelled) return;
        lastReady.current = data;
        if (mode === "stale") {
          setState({ phase: "ready", data, staleSince: formatDateTime(data.generatedAt, data.generatedAt) });
          return;
        }
        setState({ phase: "ready", data, staleSince: null });
      } catch {
        if (cancelled) return;
        const previous = lastReady.current;
        if (source !== "real" && previous !== null) {
          setState({ phase: "ready", data: previous, staleSince: formatDateTime(previous.generatedAt, previous.generatedAt) });
          return;
        }
        setState({ phase: "error", attempts: attempts.current });
      }
    }
    void run();
    const refresh = source === "real" ? window.setInterval(() => setAttempt((value) => value + 1), REAL_REFRESH_MS) : null;
    return () => {
      cancelled = true;
      if (refresh !== null) window.clearInterval(refresh);
    };
  }, [source, mode, loader, attempt]);

  useEffect(() => {
    if (source !== "real" || state.phase !== "ready" || state.data.series.length === 0) return;
    const remaining = Math.max(0, Date.parse(state.data.generatedAt) + REAL_MAX_AGE_MS - Date.now());
    const expire = () => setState({ phase: "error", attempts: attempts.current });
    const timer = window.setTimeout(expire, remaining);
    const visibility = () => { if (document.hidden || Date.now() >= Date.parse(state.data.generatedAt) + REAL_MAX_AGE_MS) expire(); };
    document.addEventListener("visibilitychange", visibility);
    return () => { window.clearTimeout(timer); document.removeEventListener("visibilitychange", visibility); };
  }, [source, state]);

  const retry = useCallback(() => {
    setState({ phase: "loading" });
    setAttempt((value) => value + 1);
  }, []);

  return { state, retry };
}

function initialState(source: LiveSourceKind): LiveLoadState {
  if (source === "real-unavailable") return { phase: "unavailable" };
  return { phase: "loading" };
}

export interface MapTabs {
  selected: number;
  select: (number: number) => void;
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
}

function nextIndex(key: string, index: number, length: number): number {
  if (key === "ArrowRight") return (index + 1) % length;
  if (key === "ArrowLeft") return (index - 1 + length) % length;
  if (key === "Home") return 0;
  if (key === "End") return length - 1;
  return -1;
}

/** Pestañas de mapas con el patrón WAI-ARIA tabs: flechas, Inicio y Fin mueven la selección y el foco. */
export function useMapTabs(maps: readonly MapDetail[], initial: number): MapTabs {
  const [selected, setSelected] = useState(initial);

  const select = useCallback((number: number) => {
    setSelected(number);
  }, []);

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      const index = maps.findIndex((map) => map.number === selected);
      const target = nextIndex(event.key, index, maps.length);
      const next = maps[target];
      if (target < 0 || !next) return;
      event.preventDefault();
      setSelected(next.number);
      document.getElementById(`tab-map-${next.number}`)?.focus();
    },
    [maps, selected],
  );

  return { selected, select, onKeyDown };
}
