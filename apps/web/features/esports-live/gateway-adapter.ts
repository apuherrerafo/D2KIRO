// Costura de presentación para el futuro gateway certificado. No importa el motor: apps/web
// conserva su frontera y recibe sólo un DTO ya saneado, sin account_id, SteamID ni credenciales.
import type { DataOrigin, LiveSnapshot, MapDetail, Series, SourceRef, Team, Tournament, Verification } from "./types";

export type GatewayFreshness = { readonly state: "fresh" | "stale" | "disconnected"; readonly observedAt: string | null };
export interface GatewayMap { readonly number: number; readonly status: MapDetail["status"]; readonly winner?: 0 | 1 | null; readonly durationSec?: number | null; readonly kills?: [number, number] | null; readonly netWorthLead?: number | null; }
export interface GatewaySeries {
  readonly id: string; readonly status: Series["status"]; readonly tournamentId: string | null;
  readonly teams: [Team | null, Team | null]; readonly verification: Verification; readonly sources: readonly SourceRef[];
  readonly flags: readonly Series["flags"][number][]; readonly maps: readonly GatewayMap[];
  readonly bestOf?: Series["bestOf"]; readonly scheduledAt?: string | null; readonly startedAt?: string | null;
  readonly score?: [number, number] | null; readonly currentMap?: number | null; readonly mapClockSec?: number | null;
}
export interface GatewaySnapshot { readonly generatedAt: string; readonly freshness: GatewayFreshness; readonly tournaments: readonly Tournament[]; readonly series: readonly GatewaySeries[]; }
export interface LiveDataGateway { load(): Promise<GatewaySnapshot>; }

function mapSeries(series: GatewaySeries): Series {
  return {
    id: series.id, status: series.status, tournamentId: series.tournamentId, teams: series.teams,
    bestOf: series.bestOf ?? null, scheduledAt: series.scheduledAt ?? null, startedAt: series.startedAt ?? null,
    score: series.score ?? null, currentMap: series.currentMap ?? null, mapClockSec: series.mapClockSec ?? null,
    verification: series.verification, sources: [...series.sources], review: [], flags: [...series.flags],
    maps: series.maps.map((map) => ({ number: map.number, status: map.status, winner: map.winner ?? null, durationSec: map.durationSec ?? null, kills: map.kills ?? null, netWorthLead: map.netWorthLead ?? null, draft: null, draftComplete: false, players: null })),
    streamUrl: null, sidesKnown: false,
  };
}

/** Traduce una respuesta ya autorizada; no hace fetch, no conserva datos personales y no inventa detalle ausente. */
export function adaptGatewaySnapshot(input: GatewaySnapshot): LiveSnapshot {
  return { generatedAt: input.generatedAt, origin: "real" satisfies DataOrigin, tournaments: [...input.tournaments], series: input.series.map(mapSeries) };
}

/** Fuente de desarrollo/prueba: permite ejercitar la misma costura sin red ni activar el flag real. */
export function createSyntheticLiveGateway(snapshot: Omit<GatewaySnapshot, "freshness">): LiveDataGateway {
  return { async load() { return { ...snapshot, freshness: { state: "fresh", observedAt: snapshot.generatedAt } }; } };
}
