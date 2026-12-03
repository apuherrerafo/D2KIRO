"use client";

import Link from "next/link";
import { useEffect } from "react";
import "./esports-live.css";
import { AppNotice } from "@/components/app-shell/AppNotice";
import { PageHead } from "@/components/app-shell/PageHead";
import { DETAIL_COPY, ESPORTS_LIVE_PATH, PAGE_COPY } from "./constants";
import { LiveError, LiveLoading, OriginNotice, SourceUnavailableNotice, StaleNotice } from "./components/LiveNotices";
import { SeriesDetail } from "./components/SeriesDetail";
import { useLiveSnapshot, type SnapshotLoader } from "./hooks";
import { loadRetained, saveRetained } from "./retention";
import { findSeries } from "./selectors";
import { EL } from "./styles";
import type { LiveLoadState, LiveSnapshot, LiveSourceKind, SyntheticMode } from "./types";

export interface SeriesDetailPageProps {
  id: string;
  source: LiveSourceKind;
  mode: SyntheticMode;
  loader?: SnapshotLoader;
}

function NotFound({ id }: { id: string }) {
  return (
    <AppNotice testId="series-not-found" title={DETAIL_COPY.notFoundTitle} tone="info">
      <p>{DETAIL_COPY.notFoundBody(id)}</p>
    </AppNotice>
  );
}

/** Lectura actual o, solo con una fuente real, la última lectura guardada en esta pestaña (degradada, nunca en vivo). */
function ReadyDetail({ data, id, staleSince }: { data: LiveSnapshot; id: string; staleSince: string | null }) {
  const current = findSeries(data.series, id);

  useEffect(() => {
    if (current) saveRetained(current, data.tournaments, data.origin);
  }, [current, data.tournaments, data.origin]);

  if (current) {
    return (
      <>
        <StaleNotice since={staleSince} />
        <SeriesDetail data={data} retained={null} series={current} />
      </>
    );
  }
  const retained = data.origin === "real" ? loadRetained(id) : null;
  if (retained === null) return <NotFound id={id} />;
  return <SeriesDetail data={{ ...data, tournaments: retained.tournaments }} retained={retained} series={retained.series} />;
}

function DetailBody({ id, onRetry, state }: { id: string; onRetry: () => void; state: LiveLoadState }) {
  if (state.phase === "unavailable") return <SourceUnavailableNotice />;
  if (state.phase === "loading") return <LiveLoading />;
  if (state.phase === "error") return <LiveError attempts={state.attempts} onRetry={onRetry} />;
  return <ReadyDetail data={state.data} id={id} staleSince={state.staleSince} />;
}

function DetailOrigin({ source }: { source: LiveSourceKind }) {
  if (source !== "synthetic") return null;
  return <OriginNotice origin="synthetic" />;
}

/** <Dominio><Cosa>: la página de detalle de una serie en ggcopilot LIVE. */
export function SeriesDetailPage({ id, loader, mode, source }: SeriesDetailPageProps) {
  const { state, retry } = useLiveSnapshot(source, mode, loader);
  return (
    <main className={`ap-main ap-main--wide ${EL.root}`} data-source={source} data-testid="esports-live-detail">
      <PageHead kicker={PAGE_COPY.kicker} title={DETAIL_COPY.pageTitle} />
      <div className="ap-actions">
        <Link className="ap-btn ap-btn--compact" data-testid="live-back" href={ESPORTS_LIVE_PATH}>
          {DETAIL_COPY.back}
        </Link>
      </div>
      <DetailOrigin source={source} />
      <DetailBody id={id} onRetry={retry} state={state} />
    </main>
  );
}
