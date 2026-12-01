"use client";

import Link from "next/link";
import { LIVE_LABELS_ES, seriesHref } from "../constants";
import { formatBestOf, previewMap, seriesTitle, tournamentName } from "../selectors";
import { EL } from "../styles";
import type { DataOrigin, Series, Tournament } from "../types";
import { DraftStrip } from "./DraftStrip";
import { MapPips } from "./MapPips";
import { SeriesMatchup } from "./Matchup";
import { FlagBadges, StatusBadge, VerificationBadge } from "./SeriesBadges";

/** <Dominio><Cosa>: tarjeta de una serie en el listado. Toda la tarjeta lleva al detalle con un único enlace. */
export function SeriesCard({ origin, series, tournaments }: { origin: DataOrigin; series: Series; tournaments: readonly Tournament[] }) {
  return (
    <article aria-label={seriesTitle(series, LIVE_LABELS_ES.tbd)} className={EL.card} data-series={series.id} data-status={series.status} data-testid="series-card">
      <header className={EL.cardHead}>
        <span className={EL.tour}>{tournamentName(tournaments, series.tournamentId)}</span>
        <span className="ap-tag" data-tone="empty">{formatBestOf(series.bestOf)}</span>
        <StatusBadge origin={origin} series={series} />
      </header>
      <SeriesMatchup series={series} />
      <MapPips series={series} />
      <DraftStrip map={previewMap(series)} series={series} />
      <footer className={EL.cardHead}>
        <VerificationBadge value={series.verification} />
        <FlagBadges series={series} />
        <Link className="ap-btn ap-btn--compact" data-testid="series-open" href={seriesHref(series.id)}>
          Ver detalle
        </Link>
      </footer>
    </article>
  );
}
