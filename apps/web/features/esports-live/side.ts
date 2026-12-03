// ggcopilot LIVE · nombre accesible de cada lado. Solo una fuente que sabe qué equipo es Radiant puede decirlo; si no,
// el lado se nombra por posición, sin inventarlo.
import type { Series, SideIndex, SideLabel } from "./types";

const KNOWN: Record<SideIndex, Omit<SideLabel, "side">> = {
  0: { text: "Radiant", glyph: "▲", known: true },
  1: { text: "Dire", glyph: "▼", known: true },
};

const POSITIONAL: Record<SideIndex, Omit<SideLabel, "side">> = {
  0: { text: "Izquierda", glyph: "A", known: false },
  1: { text: "Derecha", glyph: "B", known: false },
};

export function sideLabel(series: Pick<Series, "sidesKnown">, side: SideIndex): SideLabel {
  if (series.sidesKnown === true) return { side, ...KNOWN[side] };
  return { side, ...POSITIONAL[side] };
}
