"use client";

import { useLiveLabels } from "../labels-context";
import { formatClock, formatDateTime } from "../selectors";
import { EL } from "../styles";
import type { Series } from "../types";
import { TeamMark, TeamName } from "./TeamMark";

function Score({ series }: { series: Series }) {
  const labels = useLiveLabels();
  const score = series.score;
  if (score === null) return <span className={EL.score} data-empty="true">{labels.versus}</span>;
  return (
    <span aria-label={labels.scoreLabel(score[0], score[1])} className={EL.score} data-testid="series-score">
      <b>{score[0]}</b>
      <i aria-hidden="true">:</i>
      <b>{score[1]}</b>
    </span>
  );
}

export function clockText(series: Series, mapWord: string, scheduleTbc: string): string {
  if (series.status === "LIVE" && !series.flags.includes("STALE_LIVE")) {
    const map = series.currentMap === null ? `${mapWord} ?` : `${mapWord} ${series.currentMap}`;
    return `${map} · ${formatClock(series.mapClockSec)}`;
  }
  return formatDateTime(series.scheduledAt, scheduleTbc);
}

/** <Dominio><Cosa>: los dos equipos, el marcador y el reloj (en vivo) o la fecha (el resto). */
export function SeriesMatchup({ series, size = "md" }: { series: Series; size?: "md" | "lg" }) {
  const labels = useLiveLabels();
  return (
    <div className={EL.matchup} data-size={size}>
      <div className={EL.sideTeam}>
        <TeamMark size="lg" team={series.teams[0]} />
        <TeamName team={series.teams[0]} />
      </div>
      <div className={EL.mid}>
        <Score series={series} />
        <span className={EL.clock} data-live={series.status === "LIVE" && !series.flags.includes("STALE_LIVE") ? "true" : "false"}>
          {clockText(series, labels.mapWord, labels.scheduleTbc)}
        </span>
      </div>
      <div className={EL.sideTeam} data-side="right">
        <TeamMark size="lg" team={series.teams[1]} />
        <TeamName team={series.teams[1]} />
      </div>
    </div>
  );
}
