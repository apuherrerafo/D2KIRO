"use client";

import { AppNotice } from "@/components/app-shell/AppNotice";
import { ORIGIN_COPY, SOURCE_SCOPE_COPY, STATE_COPY } from "../constants";
import { EL } from "../styles";
import type { DataOrigin, LiveView } from "../types";

// Los estados de LIVE usan el aviso del producto (`AppNotice`): icono + palabras + regla. Ningún estado es silencioso.

/** Rótulo de procedencia: siempre visible en la cabecera de cada vista con datos sintéticos. */
export function OriginNotice({ origin }: { origin: DataOrigin }) {
  if (origin !== "synthetic") return null;
  return (
    <AppNotice testId="live-origin-synthetic" title={ORIGIN_COPY.syntheticTitle} tone="info">
      <p>{ORIGIN_COPY.syntheticBody}</p>
    </AppNotice>
  );
}

export function SourceUnavailableNotice() {
  return (
    <AppNotice testId="live-source-unavailable" title={ORIGIN_COPY.unavailableTitle} tone="warning">
      <p>{ORIGIN_COPY.unavailableBody}</p>
    </AppNotice>
  );
}

/** Limits are product state, not empty UI: the active verified source has a deliberately narrow scope. */
export function SourceScopeNotice({ view }: { view: LiveView }) {
  return (
    <AppNotice testId="live-source-scope" title="Cobertura verificada de la fuente" tone="info">
      <p>{SOURCE_SCOPE_COPY[view]}</p>
    </AppNotice>
  );
}

export function LiveLoading() {
  return (
    <div aria-live="polite" className={EL.skeleton} data-testid="live-loading" role="status">
      <p className="ap-loading">{STATE_COPY.loading}</p>
      <span aria-hidden="true" className={EL.skeletonLine} />
      <span aria-hidden="true" className={EL.skeletonLine} />
      <span aria-hidden="true" className={EL.skeletonLine} />
    </div>
  );
}

export function LiveError({ attempts, onRetry }: { attempts: number; onRetry: () => void }) {
  return (
    <AppNotice testId="live-error" title={STATE_COPY.errorTitle} tone="error">
      <p>{STATE_COPY.errorBody}</p>
      <p>{STATE_COPY.attempts(attempts)}</p>
      <div className="ap-notice-actions">
        <button className="ap-btn ap-btn--compact" data-testid="live-retry" onClick={onRetry} type="button">
          {STATE_COPY.retry}
        </button>
      </div>
    </AppNotice>
  );
}

export function StaleNotice({ since }: { since: string | null }) {
  if (since === null) return null;
  return (
    <AppNotice testId="live-stale" title={STATE_COPY.staleTitle} tone="warning">
      <p>{STATE_COPY.staleBody(since)}</p>
    </AppNotice>
  );
}

export function EmptyNotice({ title, body, testId }: { title: string; body?: string; testId: string }) {
  return (
    <AppNotice testId={testId} title={title} tone="info">
      <EmptyBody body={body} />
    </AppNotice>
  );
}

function EmptyBody({ body }: { body?: string }) {
  if (!body) return null;
  return <p>{body}</p>;
}
