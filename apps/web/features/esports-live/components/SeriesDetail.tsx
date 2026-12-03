"use client";

import Link from "next/link";
import { AppNotice } from "@/components/app-shell/AppNotice";
import { DETAIL_COPY, LIVE_LABELS_ES, seriesHref } from "../constants";
import { useMapTabs } from "../hooks";
import { RETENTION_TTL_MS, retainedAgeMinutes, type Retained } from "../retention";
import { defaultMapNumber, formatBestOf, formatDateTime, headToHead, reviewCodeLabel, safeExternalUrl, seriesTitle, tournamentName } from "../selectors";
import { EL } from "../styles";
import type { DataOrigin, LiveSnapshot, MapDetail, Series } from "../types";
import { DraftPanel, MapSummary, StatsPanel } from "./MapPanels";
import { MapLegend, MapPips } from "./MapPips";
import { SeriesMatchup } from "./Matchup";
import { FlagBadges, SourceChips, StatusBadge, TrustLegend, VerificationBadge } from "./SeriesBadges";

const TBD = LIVE_LABELS_ES.tbd;

function StreamLink({ series }: { series: Series }) {
  const stream = safeExternalUrl(series.streamUrl);
  if (stream !== null) {
    return (
      <a className="ap-btn ap-btn--solid" data-testid="stream-link" href={stream} rel="noopener noreferrer" target="_blank">
        {DETAIL_COPY.stream}
      </a>
    );
  }
  if (series.streamUrl !== null) return <span className="ap-hint" data-testid="stream-unavailable">{DETAIL_COPY.streamInvalid}</span>;
  return <span className="ap-hint" data-testid="no-stream">{DETAIL_COPY.noStream}</span>;
}

function ReviewNotes({ series }: { series: Series }) {
  if (series.review.length === 0) return null;
  return (
    <AppNotice testId="review-notes" title={DETAIL_COPY.reviewTitle} tone="warning">
      <details open>
        <summary>{DETAIL_COPY.reviewWith(series.review.map((note) => note.withKey).join(", "))}</summary>
        <ul>
          {series.review.map((note) => (
            <li key={note.withKey}>{`${note.withKey}: ${note.codes.map(reviewCodeLabel).join(" · ")}`}</li>
          ))}
        </ul>
      </details>
    </AppNotice>
  );
}

function RetainedNotice({ retained }: { retained: Retained | null }) {
  if (retained === null) return null;
  return (
    <AppNotice testId="retained-notice" title={DETAIL_COPY.retainedTitle} tone="warning">
      <p>{DETAIL_COPY.retainedBody(retainedAgeMinutes(retained.savedAtMs), RETENTION_TTL_MS / 60_000)}</p>
    </AppNotice>
  );
}

function MapTab({ map, onSelect, selected }: { map: MapDetail; onSelect: (number: number) => void; selected: boolean }) {
  function handleClick() {
    onSelect(map.number);
  }
  return (
    <button aria-controls="panel-map" aria-selected={selected} className={EL.mapTab} data-live={map.status === "LIVE" ? "true" : "false"} id={`tab-map-${map.number}`} onClick={handleClick} role="tab" tabIndex={selected ? 0 : -1} type="button">
      {map.numberKnown === false ? "Mapa en curso" : `Mapa ${map.number}`}
    </button>
  );
}

function SelectedMap({ map, series }: { map: MapDetail | undefined; series: Series }) {
  if (!map) return null;
  return (
    <div aria-labelledby={`tab-map-${map.number}`} className="ap-stack" id="panel-map" role="tabpanel">
      <MapSummary map={map} series={series} />
      <h3 className="ap-h3">{DETAIL_COPY.draftTitle}</h3>
      <DraftPanel map={map} series={series} />
      <h3 className="ap-h3">{DETAIL_COPY.statsTitle}</h3>
      <StatsPanel map={map} series={series} />
    </div>
  );
}

function MapsPanel({ series }: { series: Series }) {
  const tabs = useMapTabs(series.maps, defaultMapNumber(series));
  if (series.maps.length === 0) return <p className="ap-hint" data-testid="maps-missing">{DETAIL_COPY.mapsMissing}</p>;
  const map = series.maps.find((candidate) => candidate.number === tabs.selected);
  return (
    <>
      <div aria-label={DETAIL_COPY.mapsTabs} className={EL.mapTabs} onKeyDown={tabs.onKeyDown} role="tablist">
        {series.maps.map((candidate) => (
          <MapTab key={candidate.number} map={candidate} onSelect={tabs.select} selected={candidate.number === tabs.selected} />
        ))}
      </div>
      <SelectedMap map={map} series={series} />
    </>
  );
}

function Coverage({ origin, series }: { origin: DataOrigin; series: Series }) {
  return (
    <section aria-labelledby="h-coverage" className="ap-block" data-testid="coverage">
      <h2 className="ap-h2" id="h-coverage">{DETAIL_COPY.coverageTitle}</h2>
      <ul className={EL.coverage}>
        {DETAIL_COPY.coverageRows.map((row) => (
          <CoverageRow key={row.provider} label={row.label} present={series.sources.some((source) => source.provider === row.provider)} />
        ))}
      </ul>
      <SyntheticCoverage origin={origin} />
    </section>
  );
}

function CoverageRow({ label, present }: { label: string; present: boolean }) {
  const state = present ? DETAIL_COPY.present : DETAIL_COPY.absent;
  const glyph = present ? "✓" : "—";
  return (
    <li data-present={String(present)}>
      <span aria-hidden="true">{glyph}</span> {`${label}: ${state}`}
    </li>
  );
}

function SyntheticCoverage({ origin }: { origin: DataOrigin }) {
  if (origin !== "synthetic") return null;
  return <p className="ap-hint">{DETAIL_COPY.syntheticCoverage}</p>;
}

function HeadToHeadPanel({ data, series }: { data: LiveSnapshot; series: Series }) {
  const [a, b] = series.teams;
  return (
    <section aria-labelledby="h-h2h" className="ap-block" data-testid="h2h">
      <h2 className="ap-h2" id="h-h2h">{DETAIL_COPY.h2hTitle}</h2>
      <HeadToHeadBody a={a} b={b} data={data} series={series} />
    </section>
  );
}

function HeadToHeadBody({ a, b, data, series }: { a: Series["teams"][0]; b: Series["teams"][1]; data: LiveSnapshot; series: Series }) {
  if (a === null || b === null) return <p className="ap-hint" data-testid="h2h-unavailable">{DETAIL_COPY.h2hUnavailable}</p>;
  const record = headToHead(data.series, a, b, series.id);
  if (record.total === 0) return <p className="ap-hint" data-testid="h2h-none">{DETAIL_COPY.h2hNone}</p>;
  return (
    <ul className="ap-list" data-testid="h2h-list">
      {record.meetings.map((meeting) => (
        <li className="ap-row" key={meeting.id}>
          <Link className="ap-row-name" href={seriesHref(meeting.id)}>
            {`${seriesTitle(meeting, TBD)} · ${meeting.score?.[0] ?? 0}-${meeting.score?.[1] ?? 0}`}
          </Link>
          <span className="ap-row-meta">{formatDateTime(meeting.scheduledAt, LIVE_LABELS_ES.scheduleTbc)}</span>
        </li>
      ))}
    </ul>
  );
}

function HeaderStatus({ origin, retained, series }: { origin: DataOrigin; retained: Retained | null; series: Series }) {
  if (retained !== null) return <span className="ap-tag" data-testid="retained-badge" data-tone="pending">Última lectura guardada</span>;
  return <StatusBadge origin={origin} series={series} />;
}

/** <Dominio><Cosa>: el detalle de una serie: resumen, mapas con draft y estadísticas, cobertura e historial. */
export function SeriesDetail({ data, retained, series }: { data: LiveSnapshot; retained: Retained | null; series: Series }) {
  return (
    <>
      <section aria-label={DETAIL_COPY.summaryLabel} className="ap-block" data-series={series.id} data-testid="series-detail">
        <div className={EL.cardHead}>
          <span className={EL.tour}>{tournamentName(data.tournaments, series.tournamentId)}</span>
          <span className="ap-tag" data-tone="empty">{formatBestOf(series.bestOf)}</span>
          <HeaderStatus origin={data.origin} retained={retained} series={series} />
        </div>
        <RetainedNotice retained={retained} />
        <h2 className="ap-h2">{seriesTitle(series, TBD)}</h2>
        <SeriesMatchup series={series} size="lg" />
        <MapPips series={series} />
        <MapLegend />
        <div className={EL.cardHead}>
          <VerificationBadge value={series.verification} />
          <SourceChips sources={series.sources} />
          <FlagBadges series={series} />
        </div>
        <div className="ap-actions">
          <StreamLink series={series} />
        </div>
        <ReviewNotes series={series} />
        <TrustLegend />
      </section>
      <section aria-labelledby="h-maps" className="ap-block" data-testid="series-maps">
        <h2 className="ap-h2" id="h-maps">{DETAIL_COPY.mapsTitle}</h2>
        <MapsPanel series={series} />
      </section>
      <div className="ap-grid ap-grid--2">
        <Coverage origin={data.origin} series={series} />
        <HeadToHeadPanel data={data} series={series} />
      </div>
    </>
  );
}
