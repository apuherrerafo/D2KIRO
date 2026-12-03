// ggcopilot LIVE · Showcase: el bloque de descubrimiento de LIVE. Reutiliza las mismas piezas que la vista completa
// (SeriesMatchup, MapPips, DraftStrip, LiveIndicator): un cambio en LIVE se refleja aquí sin duplicar código.
// No lleva encabezado propio: el host (la portada) pone su sección con su h2 y este bloque vive debajo.
"use client";

import "./esports-live.css";
import { DraftStrip } from "./components/DraftStrip";
import { LiveIndicator } from "./components/LiveIndicator";
import { MapPips } from "./components/MapPips";
import { SeriesMatchup } from "./components/Matchup";
import { useLiveLabels } from "./labels-context";
import { formatBestOf, previewMap } from "./selectors";
import { EL } from "./styles";
import type { DataOrigin, ShowcaseCopy, ShowcaseItem, ShowcaseState } from "./types";

export interface LiveShowcaseProps {
  copy: ShowcaseCopy;
  exploreHref: string;
  state: ShowcaseState;
}

function DemoPill({ copy, origin }: { copy: ShowcaseCopy; origin: DataOrigin }) {
  if (origin !== "synthetic") return null;
  return (
    <span className={EL.pill} data-testid="showcase-demo-pill">
      {copy.demoPill}
    </span>
  );
}

function StatusTag({ item, origin }: { item: ShowcaseItem; origin: DataOrigin }) {
  const labels = useLiveLabels();
  if (item.kind !== "live") return <span className="ap-tag" data-tone="empty">{labels.kindText[item.kind]}</span>;
  if (origin === "synthetic") return <LiveIndicator tone="demo" />;
  if (item.series.flags.includes("LIVE_UNCONFIRMED")) return <LiveIndicator tone="unconfirmed" />;
  return <LiveIndicator tone="live" />;
}

function DemoNote({ copy, origin }: { copy: ShowcaseCopy; origin: DataOrigin }) {
  if (origin !== "synthetic") return null;
  return (
    <p className={EL.note} data-testid="showcase-demo-note">
      {copy.demoNote}
    </p>
  );
}

function MatchPreview({ copy, item, origin }: { copy: ShowcaseCopy; item: ShowcaseItem; origin: DataOrigin }) {
  const labels = useLiveLabels();
  const { series } = item;
  const name = labels.matchLabel(labels.kindText[item.kind], series.teams[0]?.name ?? labels.tbd, series.teams[1]?.name ?? labels.tbd);
  return (
    <article aria-label={name} className={EL.card} data-origin={origin} data-series={series.id} data-testid="showcase-match">
      <header className={EL.cardHead}>
        <span className={EL.tour}>{item.tournament}</span>
        <span className="ap-tag" data-tone="empty">{formatBestOf(series.bestOf)}</span>
        <StatusTag item={item} origin={origin} />
      </header>
      <SeriesMatchup series={series} />
      <MapPips series={series} />
      <DraftStrip map={previewMap(series)} series={series} />
      <DemoNote copy={copy} origin={origin} />
    </article>
  );
}

function ShowcaseLoading({ copy }: { copy: ShowcaseCopy }) {
  return (
    <div aria-live="polite" className={EL.skeleton} data-testid="showcase-loading" role="status">
      <span className="ap-sr">{copy.loading}</span>
      <span aria-hidden="true" className={EL.skeletonLine} />
      <span aria-hidden="true" className={EL.skeletonLine} />
      <span aria-hidden="true" className={EL.skeletonLine} />
    </div>
  );
}

function ShowcaseEmpty({ copy }: { copy: ShowcaseCopy }) {
  return (
    <div className={EL.card} data-testid="showcase-empty">
      <p className="ap-h3">{copy.emptyTitle}</p>
      <p className={EL.note}>{copy.emptyHint}</p>
    </div>
  );
}

function ShowcaseStage({ copy, state }: { copy: ShowcaseCopy; state: ShowcaseState }) {
  if (state.kind === "loading") return <ShowcaseLoading copy={copy} />;
  if (state.kind === "empty") return <ShowcaseEmpty copy={copy} />;
  return <MatchPreview copy={copy} item={state.item} origin={state.origin} />;
}

function HeadPill({ copy, state }: { copy: ShowcaseCopy; state: ShowcaseState }) {
  if (state.kind !== "ready") return null;
  return <DemoPill copy={copy} origin={state.origin} />;
}

/** <Dominio><Cosa>: el Showcase de LIVE. Un enlace (no un botón primario): el compromiso principal de la portada
 *  sigue siendo COACH. */
export function LiveShowcase({ copy, exploreHref, state }: LiveShowcaseProps) {
  return (
    <div className={EL.showcase} data-state={state.kind} data-testid="live-showcase">
      <div className={EL.showcaseCopy}>
        <div className={EL.showcaseHead}>
          <span className={EL.wordmark}>
            {copy.wordmark} <b>{copy.product}</b>
          </span>
          <HeadPill copy={copy} state={state} />
        </div>
        <ul className={EL.points}>
          {copy.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
        <a className={EL.cta} data-testid="showcase-cta" href={exploreHref}>
          {copy.cta} <span aria-hidden="true">→</span>
        </a>
        <p className={EL.note} data-testid="showcase-availability">
          {copy.availability}
        </p>
      </div>
      <div className={EL.showcaseStage}>
        <ShowcaseStage copy={copy} state={state} />
      </div>
    </div>
  );
}
