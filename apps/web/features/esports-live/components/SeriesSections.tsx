"use client";

import type { ReactNode } from "react";
import { PAGE_COPY } from "../constants";
import { finishedSeries, formatDay, groupByDay, liveSeries, tournamentSummaries, upcomingSeries } from "../selectors";
import { EL } from "../styles";
import type { LiveSnapshot, LiveView, Series } from "../types";
import { EmptyNotice } from "./LiveNotices";
import { SeriesCard } from "./SeriesCard";

function CardGrid({ data, items }: { data: LiveSnapshot; items: readonly Series[] }) {
  return (
    <ul className={EL.grid}>
      {items.map((series) => (
        <li key={series.id}>
          <SeriesCard origin={data.origin} series={series} tournaments={data.tournaments} />
        </li>
      ))}
    </ul>
  );
}

function Group({ children, hint, testId, title }: { children: ReactNode; hint?: string; testId: string; title: string }) {
  return (
    <section aria-label={title} className="ap-stack" data-testid={testId}>
      <h2 className="ap-h2">{title}</h2>
      <GroupHint hint={hint} />
      {children}
    </section>
  );
}

function GroupHint({ hint }: { hint?: string }) {
  if (!hint) return null;
  return <p className="ap-hint">{hint}</p>;
}

function LiveSection({ data }: { data: LiveSnapshot }) {
  const { confirmed, unconfirmed } = liveSeries(data.series);
  if (confirmed.length === 0 && unconfirmed.length === 0) return <EmptyNotice body={PAGE_COPY.noLiveHint} testId="live-empty" title={PAGE_COPY.noLive} />;
  return (
    <>
      <ConfirmedGroup data={data} items={confirmed} />
      <UnconfirmedGroup data={data} items={unconfirmed} />
    </>
  );
}

function ConfirmedGroup({ data, items }: { data: LiveSnapshot; items: Series[] }) {
  if (items.length === 0) return null;
  return (
    <Group testId="live-confirmed" title={PAGE_COPY.liveConfirmed}>
      <CardGrid data={data} items={items} />
    </Group>
  );
}

function UnconfirmedGroup({ data, items }: { data: LiveSnapshot; items: Series[] }) {
  if (items.length === 0) return null;
  return (
    <Group hint={PAGE_COPY.liveUnconfirmedHint} testId="live-unconfirmed" title={PAGE_COPY.liveUnconfirmed}>
      <CardGrid data={data} items={items} />
    </Group>
  );
}

function dayTitle(key: string): string {
  if (key === "sin-fecha") return PAGE_COPY.scheduleTbc;
  return formatDay(`${key}T00:00:00Z`);
}

function UpcomingSection({ data, tournamentId }: { data: LiveSnapshot; tournamentId: string | null }) {
  const items = upcomingSeries(data.series, tournamentId);
  if (items.length === 0) return <EmptyNotice testId="upcoming-empty" title={PAGE_COPY.noUpcoming} />;
  return (
    <Group testId="upcoming" title={PAGE_COPY.upcoming}>
      {groupByDay(items).map((group) => (
        <div className="ap-stack" key={group.key}>
          <h3 className={EL.dayHead}>{dayTitle(group.key)}</h3>
          <CardGrid data={data} items={group.items} />
        </div>
      ))}
    </Group>
  );
}

function ResultsSection({ data, tournamentId }: { data: LiveSnapshot; tournamentId: string | null }) {
  const { settled, disputed } = finishedSeries(data.series, tournamentId);
  if (settled.length === 0 && disputed.length === 0) return <EmptyNotice testId="results-empty" title={PAGE_COPY.noResults} />;
  return (
    <>
      <SettledGroup data={data} items={settled} />
      <DisputedGroup data={data} items={disputed} />
    </>
  );
}

function SettledGroup({ data, items }: { data: LiveSnapshot; items: Series[] }) {
  if (items.length === 0) return null;
  return (
    <Group testId="results" title={PAGE_COPY.results}>
      <CardGrid data={data} items={items} />
    </Group>
  );
}

function DisputedGroup({ data, items }: { data: LiveSnapshot; items: Series[] }) {
  if (items.length === 0) return null;
  return (
    <Group hint={PAGE_COPY.disputedHint} testId="results-disputed" title={PAGE_COPY.disputed}>
      <CardGrid data={data} items={items} />
    </Group>
  );
}

function TournamentsSection({ data }: { data: LiveSnapshot }) {
  const summaries = tournamentSummaries(data.series, data.tournaments);
  if (summaries.length === 0) return <EmptyNotice testId="tournaments-empty" title={PAGE_COPY.noTournaments} />;
  return (
    <Group testId="tournaments" title={PAGE_COPY.tournaments}>
      <ul className="ap-list">
        {summaries.map((summary) => (
          <li className="ap-row" data-tournament={summary.tournament.id} key={summary.tournament.id}>
            <div className="ap-row-text">
              <span className="ap-row-name">{summary.tournament.name}</span>
              <span className="ap-row-meta">{PAGE_COPY.tournamentCounts(summary.live, summary.upcoming, summary.finished)}</span>
            </div>
          </li>
        ))}
      </ul>
    </Group>
  );
}

/** <Dominio><Cosa>: el contenido de la sección elegida. Cada sección tiene su estado vacío propio. */
export function SeriesSections({ data, tournamentId, view }: { data: LiveSnapshot; tournamentId: string | null; view: LiveView }) {
  if (view === "upcoming") return <UpcomingSection data={data} tournamentId={tournamentId} />;
  if (view === "results") return <ResultsSection data={data} tournamentId={tournamentId} />;
  if (view === "tournaments") return <TournamentsSection data={data} />;
  return <LiveSection data={data} />;
}
