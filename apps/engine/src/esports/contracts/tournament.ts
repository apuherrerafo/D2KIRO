import type { PandaScoreId } from "./ids";
import type { UtcTimestamp } from "./timestamp";

// Torneo del catálogo PandaScore. No existe clasificación Tier 1-3 propia: sólo el tier original del proveedor,
// que no equivale a tiers competitivos externos.
export interface Tournament {
  readonly id: PandaScoreId;
  readonly name: string;
  readonly leagueId?: PandaScoreId;
  readonly leagueName?: string;
  // Fase del torneo (por ejemplo la serie o etapa que reporta el proveedor).
  readonly stage?: string;
  readonly providerTier?: string;
  // Timestamps UTC normalizados.
  readonly beginAt?: UtcTimestamp;
  readonly endAt?: UtcTimestamp;
}
