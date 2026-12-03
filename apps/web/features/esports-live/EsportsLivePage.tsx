"use client";

import Link from "next/link";
import { PageHead } from "@/components/app-shell/PageHead";
import "./esports-live.css";
import { COACH_PATH, PAGE_COPY } from "./constants";
import { LiveTabs } from "./components/LiveTabs";
import { EmptyNotice, LiveError, LiveLoading, OriginNotice, SourceScopeNotice, SourceUnavailableNotice, StaleNotice } from "./components/LiveNotices";
import { MapLegend } from "./components/MapPips";
import { SeriesSections } from "./components/SeriesSections";
import { TrustLegend } from "./components/SeriesBadges";
import { TournamentFilter } from "./components/TournamentFilter";
import { STATE_COPY } from "./constants";
import { useLiveSnapshot, type SnapshotLoader } from "./hooks";
import { resolveTournamentFilter } from "./selectors";
import { EL } from "./styles";
import type { LiveLoadState, LiveSnapshot, LiveSourceKind, LiveView, SyntheticMode } from "./types";

export interface EsportsLivePageProps {
  source: LiveSourceKind;
  view: LiveView;
  mode: SyntheticMode;
  tournament: string | null;
  /** Costura de prueba: por defecto, el fixture sintético. */
  loader?: SnapshotLoader;
}

function needsFilter(view: LiveView): boolean {
  return view === "upcoming" || view === "results";
}

function Filter({ data, mode, tournamentId, view }: { data: LiveSnapshot; mode: SyntheticMode; tournamentId: string | null; view: LiveView }) {
  if (!needsFilter(view)) return null;
  return <TournamentFilter mode={mode} selected={tournamentId} tournaments={data.tournaments} view={view} />;
}

function ReadyBody({ data, mode, staleSince, tournament, view }: { data: LiveSnapshot; mode: SyntheticMode; staleSince: string | null; tournament: string | null; view: LiveView }) {
  const tournamentId = resolveTournamentFilter(tournament, data.tournaments);
  if (data.series.length === 0) return <><SourceScopeNotice view={view} /><EmptyNotice body={STATE_COPY.emptyBody} testId="live-source-empty" title={STATE_COPY.emptyTitle} /></>;
  return (
    <>
      <StaleNotice since={staleSince} />
      <SourceScopeNotice view={view} />
      <Filter data={data} mode={mode} tournamentId={tournamentId} view={view} />
      <SeriesSections data={data} tournamentId={tournamentId} view={view} />
      <MapLegend />
      <TrustLegend />
    </>
  );
}

function LiveBody({ mode, onRetry, state, tournament, view }: { mode: SyntheticMode; onRetry: () => void; state: LiveLoadState; tournament: string | null; view: LiveView }) {
  if (state.phase === "unavailable") return <SourceUnavailableNotice />;
  if (state.phase === "loading") return <LiveLoading />;
  if (state.phase === "error") return <LiveError attempts={state.attempts} onRetry={onRetry} />;
  return <ReadyBody data={state.data} mode={mode} staleSince={state.staleSince} tournament={tournament} view={view} />;
}

function HeadOrigin({ source }: { source: LiveSourceKind }) {
  if (source !== "synthetic") return null;
  return <OriginNotice origin="synthetic" />;
}

/** <Dominio><Cosa>: la página de D2KIRO LIVE dentro del producto (beta privada; la sesión la exige `proxy.ts`). */
export function EsportsLivePage({ loader, mode, source, tournament, view }: EsportsLivePageProps) {
  const { state, retry } = useLiveSnapshot(source, mode, loader);
  return (
    <main className={`ap-main ap-main--wide ${EL.root}`} data-source={source} data-testid="esports-live-page">
      <PageHead kicker={PAGE_COPY.kicker} lede={PAGE_COPY.lede} title={PAGE_COPY.title} />
      <div className="ap-actions">
        <Link className="ap-btn ap-btn--compact" data-testid="live-coach-link" href={COACH_PATH}>
          {PAGE_COPY.coachLink}
        </Link>
      </div>
      <HeadOrigin source={source} />
      <LiveTabs current={view} mode={mode} />
      <LiveBody mode={mode} onRetry={retry} state={state} tournament={tournament} view={view} />
    </main>
  );
}
