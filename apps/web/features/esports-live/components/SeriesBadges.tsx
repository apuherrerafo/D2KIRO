"use client";

import { FLAG_LABEL, PROVIDER_LABEL, STATUS_TEXT, TRUST, TRUST_ORDER } from "../constants";
import { EL } from "../styles";
import type { DataOrigin, Series, SourceRef, Verification } from "../types";
import { LiveIndicator } from "./LiveIndicator";

// Etiquetas de estado: siempre en palabras (`ap-tag`), el tono del borde es solo el segundo canal.

export function VerificationBadge({ value }: { value: Verification }) {
  const trust = TRUST[value];
  return (
    <span className="ap-tag" data-testid="verification-badge" data-tone={trust.firm ? "ok" : "pending"} data-verification={value} title={trust.meaning}>
      {trust.label}
    </span>
  );
}

/** En vivo: el indicador propio (demo si los datos son sintéticos). Cualquier otro estado: una etiqueta neutra. */
export function StatusBadge({ origin, series }: { origin: DataOrigin; series: Series }) {
  if (series.flags.includes("STALE_LIVE")) return <span className="ap-tag" data-testid="live-stale-status" data-tone="pending">Dato desactualizado</span>;
  if (series.status !== "LIVE") return <span className="ap-tag" data-tone="empty">{STATUS_TEXT[series.status]}</span>;
  if (origin === "synthetic") return <LiveIndicator tone="demo" />;
  if (series.flags.includes("LIVE_UNCONFIRMED")) return <LiveIndicator tone="unconfirmed" />;
  return <LiveIndicator tone="live" />;
}

export function FlagBadges({ series }: { series: Series }) {
  if (series.flags.length === 0) return null;
  return (
    <ul aria-label="Avisos de la serie" className={EL.badges}>
      {series.flags.map((flag) => (
        <li className="ap-tag" data-flag={flag} data-tone="pending" key={flag}>
          {FLAG_LABEL[flag]}
        </li>
      ))}
    </ul>
  );
}

function sourceKey(source: SourceRef): string {
  return `${source.provider}:${source.originalId}`;
}

export function SourceChips({ sources }: { sources: readonly SourceRef[] }) {
  if (sources.length === 0) return null;
  return (
    <ul aria-label="Fuentes" className={EL.badges}>
      {sources.map((source) => (
        <li className="ap-tag" data-provider={source.provider} data-tone="empty" key={sourceKey(source)}>
          {PROVIDER_LABEL[source.provider]}
        </li>
      ))}
    </ul>
  );
}

export function TrustLegend() {
  return (
    <details className={EL.note} data-testid="trust-legend">
      <summary>Qué significa cada nivel de confianza</summary>
      <dl className={EL.summary}>
        {TRUST_ORDER.map((level) => (
          <div key={level}>
            <dt>{TRUST[level].label}</dt>
            <dd>{TRUST[level].meaning}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
