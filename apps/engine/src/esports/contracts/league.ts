import type { UtcTimestamp } from "./timestamp";

// Liga de Valve: league_id en Steam y Valve, leagueid en OpenDota. Es una constante pública (no un dato personal) y
// cabe en un number. Tipo nominal: un number plano no es asignable; sólo `leagueId` valida (rechaza 0, negativos y
// no enteros: 0 en la fuente significa "sin liga").
export type LeagueId = number & { readonly __leagueId: true };

export function leagueId(value: number): LeagueId {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) {
    throw new Error("leagueId: debe ser un entero seguro mayor que 0");
  }
  return value as LeagueId;
}

// Entrada del catálogo de Valve (GetLeagueInfoList). `tier` se conserva tal cual: NO es el ranking competitivo
// Tier 1/2/3 de la comunidad. Un campo que la fuente no entrega (o entrega en 0) se omite, nunca se inventa.
export interface ValveLeague {
  readonly leagueId: LeagueId;
  readonly name?: string;
  readonly tier: number;
  readonly region?: number;
  readonly totalPrizePool?: number;
  readonly status?: number;
  readonly mostRecentActivity?: UtcTimestamp;
  readonly startAt?: UtcTimestamp;
  readonly endAt?: UtcTimestamp;
}

export type OpenDotaLeagueTier = "professional" | "premium" | "amateur" | "excluded";

// Entrada de OpenDota (/leagues). Sin `tier` cuando la fuente lo entrega nulo.
export interface OpenDotaLeague {
  readonly leagueId: LeagueId;
  readonly name?: string;
  readonly tier?: OpenDotaLeagueTier;
}

// pending = sin clasificación segura (discrepancia, liga desconocida o sin catálogo). No es profesional ni amateur.
export type LeagueClassification = "professional" | "amateur" | "pending";

export type ClassificationBasis =
  | "valve_tier"
  | "opendota_fallback"
  | "discrepancy"
  | "unknown_league"
  | "unclassified_tier"
  | "no_catalog";

export interface LeagueVerdict {
  readonly leagueId: LeagueId;
  readonly classification: LeagueClassification;
  readonly basis: ClassificationBasis;
}
