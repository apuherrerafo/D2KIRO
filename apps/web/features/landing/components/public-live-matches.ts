export type LiveSeries = { seriesId: string; tournament: string; teams: [string, string]; score: [number, number]; mapReported: boolean };
export type PublicLiveMatches = { state: "reported" | "none" | "unknown"; partial: boolean; expiresAt: string | null; tournaments: string[]; series: LiveSeries[] };
export const UNKNOWN_LIVE_MATCHES: PublicLiveMatches = { state: "unknown", partial: false, expiresAt: null, tournaments: [], series: [] };
const MAX_AGE = 90_000;

function name(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= 100 && !/[\x00-\x1f\x7f]/.test(value);
}
function wins(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 4;
}

/** Anything stale, malformed or claiming a verified broadcast is unknown: no feed can prove one today. */
export function parseLiveMatches(value: unknown, now: number): PublicLiveMatches {
  if (!value || typeof value !== "object") return UNKNOWN_LIVE_MATCHES;
  const data = value as Record<string, unknown>;
  if (data.schema !== "live-matches/v1" || (data.state !== "reported" && data.state !== "none")) return UNKNOWN_LIVE_MATCHES;
  if (typeof data.observedAt !== "string" || typeof data.expiresAt !== "string" || !Array.isArray(data.series) || data.series.length > 40 || !Array.isArray(data.tournaments) || !data.tournaments.every(name)) return UNKNOWN_LIVE_MATCHES;
  const observed = Date.parse(data.observedAt);
  const expires = Date.parse(data.expiresAt);
  if (!Number.isFinite(observed) || !Number.isFinite(expires) || observed > now + 5_000 || expires <= now || expires - observed > MAX_AGE) return UNKNOWN_LIVE_MATCHES;
  const series: LiveSeries[] = [];
  for (const entry of data.series) {
    const item = (entry ?? {}) as Record<string, unknown>;
    const map = (item.map ?? {}) as Record<string, unknown>;
    const { seriesId, tournament, teams, score } = item;
    if (typeof seriesId !== "string" || !/^[1-9]\d{0,19}$/.test(seriesId) || !name(tournament) || item.broadcast !== "unverified") return UNKNOWN_LIVE_MATCHES;
    if (!Array.isArray(teams) || teams.length !== 2 || !teams.every(name) || !Array.isArray(score) || score.length !== 2 || !score.every(wins)) return UNKNOWN_LIVE_MATCHES;
    series.push({ seriesId, tournament, teams: [teams[0], teams[1]], score: [score[0], score[1]], mapReported: map.status === "reported" });
  }
  if ((data.state === "reported") !== series.length > 0) return UNKNOWN_LIVE_MATCHES;
  return { state: data.state, partial: data.partial === true, expiresAt: data.expiresAt, tournaments: data.tournaments, series };
}
