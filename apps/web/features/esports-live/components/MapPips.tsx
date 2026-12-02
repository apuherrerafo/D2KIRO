"use client";

import { MAP_LEGEND } from "../constants";
import { useLiveLabels } from "../labels-context";
import { EL } from "../styles";
import type { LiveLabels, MapDetail, Series } from "../types";

export type PipState = "won-left" | "won-right" | "live" | "unconfirmed" | "pending" | "none";

export interface Pip {
  number: number;
  state: PipState;
  glyph: string;
  label: string;
}

function pipFor(map: MapDetail | undefined, number: number, series: Series, labels: LiveLabels): Pip {
  if (map?.status === "FINISHED" && map.winner !== null) {
    const team = series.teams[map.winner]?.name ?? labels.tbd;
    if (map.winner === 0) return { number, state: "won-left", glyph: "A", label: labels.mapWon(number, team) };
    return { number, state: "won-right", glyph: "B", label: labels.mapWon(number, team) };
  }
  if (map?.status === "LIVE") return { number, state: "live", glyph: "●", label: labels.mapLive(number) };
  if (map?.status === "UNCONFIRMED") return { number, state: "unconfirmed", glyph: "?", label: labels.mapUnconfirmed(number) };
  if (map?.status === "PENDING") return { number, state: "pending", glyph: "", label: labels.mapPending(number) };
  return { number, state: "none", glyph: "", label: labels.mapNoData(number) };
}

/** Un pip por mapa: número + letra del ganador (A/B), ● si está en vivo. El color nunca es el único canal. */
export function pipsFor(series: Series, labels: LiveLabels): Pip[] {
  const unknownCurrent = series.maps.find((map) => map.numberKnown === false);
  if (unknownCurrent) {
    const state: PipState = unknownCurrent.status === "LIVE" ? "live" : "unconfirmed";
    return [{ number: 0, state, glyph: state === "live" ? "●" : "?", label: "Mapa en curso: número no informado por la fuente" }];
  }
  const total = series.bestOf ?? series.maps.length;
  return Array.from({ length: total }, (_unused, index) => pipFor(series.maps[index], index + 1, series, labels));
}

function PipGlyph({ glyph }: { glyph: string }) {
  if (glyph === "") return null;
  return (
    <sup aria-hidden="true" className={EL.pipGlyph}>
      {glyph}
    </sup>
  );
}

export function MapPips({ series }: { series: Series }) {
  const labels = useLiveLabels();
  const pips = pipsFor(series, labels);
  if (pips.length === 0) return null;
  return (
    <ol aria-label={labels.mapsLabel} className={EL.pips} data-testid="map-pips">
      {pips.map((pip) => (
        <li aria-label={pip.label} className={EL.pip} data-state={pip.state} key={pip.number} title={pip.label}>
          <span aria-hidden="true">{pip.number === 0 ? "?" : pip.number}</span>
          <PipGlyph glyph={pip.glyph} />
        </li>
      ))}
    </ol>
  );
}

/** Leyenda visible de los indicadores de mapa (solo en el producto, en español). */
export function MapLegend() {
  return (
    <p className={EL.legend} data-testid="map-legend">
      <span>{MAP_LEGEND.title}</span>
      <span>1A {MAP_LEGEND.left}</span>
      <span>1B {MAP_LEGEND.right}</span>
      <span>1● {MAP_LEGEND.live}</span>
      <span>1 {MAP_LEGEND.pending}</span>
    </p>
  );
}
