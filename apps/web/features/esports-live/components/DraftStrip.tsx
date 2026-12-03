"use client";

import { HeroIcon } from "@/design/canonical/hero-media";
import { useLiveLabels } from "../labels-context";
import { picksBySide } from "../selectors";
import { EL } from "../styles";
import type { DraftStep, MapDetail, Series, SideIndex } from "../types";

const SIDES: readonly SideIndex[] = [0, 1];

function StripSide({ picks, teamLabel }: { picks: DraftStep[]; teamLabel: string }) {
  return (
    <ul aria-label={teamLabel} className={EL.stripSide}>
      {picks.map((pick) => (
        <li key={`${pick.side}-${pick.action}-${pick.heroId ?? pick.hero}`} title={pick.hero}>
          <HeroIcon alt={pick.hero} hero={pick.heroId ?? pick.hero} name={pick.hero} size="md" />
        </li>
      ))}
    </ul>
  );
}

/** <Dominio><Cosa>: picks de los dos equipos en una línea de retratos canónicos, para leer una tarjeta sin abrirla. */
export function DraftStrip({ map, series }: { map: MapDetail | undefined; series: Series }) {
  const labels = useLiveLabels();
  const left = picksBySide(map, 0);
  const right = picksBySide(map, 1);
  if (left.length === 0 && right.length === 0) return null;
  const bySide: Record<SideIndex, DraftStep[]> = { 0: left, 1: right };
  return (
    <div aria-label={labels.picksLabel} className={EL.strip} data-testid="draft-strip" role="group">
      {SIDES.map((side) => (
        <StripSide key={side} picks={bySide[side]} teamLabel={labels.picksOf(series.teams[side]?.name ?? labels.tbd)} />
      ))}
    </div>
  );
}
