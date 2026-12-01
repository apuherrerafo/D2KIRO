// Clasificación de una liga a partir de los catálogos. Función pura. Valve es la fuente primaria: su `tier` >= 2 es
// la clasificación PROFESIONAL PROVISIONAL (incluye premium, torneos pequeños y de streamers); no equivale al ranking
// competitivo Tier 1/2/3. OpenDota es respaldo cuando Valve no está usable y detector de discrepancias.
// Ante discrepancia, liga desconocida o tier sin significado: pending (nunca se adivina).
import type { LeagueId, LeagueVerdict, OpenDotaLeague, ValveLeague } from "../contracts";

export const PROFESSIONAL_MIN_TIER = 2;

// null = catálogo no usable (nunca cargado, vencido o rechazado).
export interface LeagueSources {
  readonly valve: ReadonlyMap<LeagueId, ValveLeague> | null;
  readonly openDota: ReadonlyMap<LeagueId, OpenDotaLeague> | null;
}

const isProfessionalTier = (tier: OpenDotaLeague["tier"]) => tier === "professional" || tier === "premium";
const isAmateurTier = (tier: OpenDotaLeague["tier"]) => tier === "amateur" || tier === "excluded";

export function classifyLeague(id: LeagueId, sources: LeagueSources): LeagueVerdict {
  const od = sources.openDota?.get(id);
  if (sources.valve !== null) {
    const valve = sources.valve.get(id);
    if (valve === undefined) return { leagueId: id, classification: "pending", basis: "unknown_league" };
    if (valve.tier < 1) return { leagueId: id, classification: "pending", basis: "unclassified_tier" };
    if (valve.tier >= PROFESSIONAL_MIN_TIER) {
      const clash = od !== undefined && isAmateurTier(od.tier);
      return clash
        ? { leagueId: id, classification: "pending", basis: "discrepancy" }
        : { leagueId: id, classification: "professional", basis: "valve_tier" };
    }
    const clash = od !== undefined && isProfessionalTier(od.tier);
    return clash
      ? { leagueId: id, classification: "pending", basis: "discrepancy" }
      : { leagueId: id, classification: "amateur", basis: "valve_tier" };
  }
  if (sources.openDota === null) return { leagueId: id, classification: "pending", basis: "no_catalog" };
  if (od === undefined || od.tier === undefined) return { leagueId: id, classification: "pending", basis: "unknown_league" };
  return isProfessionalTier(od.tier)
    ? { leagueId: id, classification: "professional", basis: "opendota_fallback" }
    : { leagueId: id, classification: "amateur", basis: "opendota_fallback" };
}
