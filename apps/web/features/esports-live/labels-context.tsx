// ggcopilot LIVE · idioma de las piezas compartidas. El producto está en español (por defecto); la portada pública, en
// inglés, envuelve el Showcase con sus propias palabras. Ninguna pieza decide su idioma por su cuenta.
"use client";

import { createContext, useContext, type ReactNode } from "react";
import { LIVE_LABELS_ES } from "./constants";
import type { LiveLabels } from "./types";

const LiveLabelsContext = createContext<LiveLabels>(LIVE_LABELS_ES);

export function LiveLabelsProvider({ children, labels }: { children: ReactNode; labels: LiveLabels }) {
  return <LiveLabelsContext.Provider value={labels}>{children}</LiveLabelsContext.Provider>;
}

export function useLiveLabels(): LiveLabels {
  return useContext(LiveLabelsContext);
}
