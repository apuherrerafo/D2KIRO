import { parseLiveMatches } from "./public-live-matches";

export type VerifiedBroadcast = { state: "verified"; channel: string; teams: [string, string]; tournament: string; expiresAt: string; seriesId: string };
export type BroadcastState = VerifiedBroadcast | { state: "unknown" };
export const UNKNOWN_BROADCAST = { state: "unknown" } as const;
export type BroadcastChannel = { channel: string; tournament: string; teams: [string, string] | null; seriesId: string | null; expiresAt: string; matchExpiresAt?: string };
export type BroadcastChoices = { state: "verified" | "reported"; channels: BroadcastChannel[] } | { state: "unknown" };
const REVIEW_TTL = 120_000;

/** Human video review is short-lived and must match a fresh, independently reported active map. */
export function projectReviewedBroadcast(review: unknown, feed: unknown, now: number): BroadcastState {
  if (!review || typeof review !== "object" || Array.isArray(review)) return UNKNOWN_BROADCAST;
  const r = review as Record<string, unknown>;
  if (r.method !== "human-video" || typeof r.seriesId !== "string" || typeof r.matchId !== "string" || !/^[1-9]\d{0,19}$/.test(r.matchId) || typeof r.channel !== "string" || !/^[a-z0-9_]{4,25}$/.test(r.channel) || typeof r.reviewedAt !== "string" || !Array.isArray(r.teams) || r.teams.length !== 2 || !r.teams.every(x => typeof x === "string")) return UNKNOWN_BROADCAST;
  const reviewedAt = Date.parse(r.reviewedAt);
  if (!Number.isFinite(reviewedAt) || reviewedAt > now || now - reviewedAt >= REVIEW_TTL) return UNKNOWN_BROADCAST;
  const live = parseLiveMatches(feed, now);
  const teams = r.teams;
  const matches = live.series.filter(s => s.seriesId === r.seriesId && s.mapReported && s.teams[0] === teams[0] && s.teams[1] === teams[1]);
  if (live.state !== "reported" || matches.length !== 1 || !live.expiresAt) return UNKNOWN_BROADCAST;
  const raw = feed as { series: Array<{ seriesId: string; map?: { matchId?: unknown } }> };
  if (raw.series.filter(s => s.seriesId === r.seriesId && s.map?.matchId === r.matchId).length !== 1) return UNKNOWN_BROADCAST;
  const match = matches[0]!;
  return { state: "verified", channel: r.channel, teams: match.teams, tournament: match.tournament, seriesId: match.seriesId,
    expiresAt: new Date(Math.min(reviewedAt + REVIEW_TTL, Date.parse(live.expiresAt))).toISOString() };
}

/** A tournament review confirms the channel and event, not the current match or map. */
export function projectReviewedBroadcasts(input: unknown, feed: unknown, now: number): BroadcastChoices {
  if (!input || typeof input !== "object" || Array.isArray(input)) return UNKNOWN_BROADCAST;
  const data = input as Record<string, unknown>;
  const reviews = "reviews" in data ? data.reviews : [data];
  if (!Array.isArray(reviews) || reviews.length > 5) return UNKNOWN_BROADCAST;
  const channels: BroadcastChannel[] = [];
  const seen = new Set<string>();
  for (const review of reviews) {
    if (!review || typeof review !== "object" || Array.isArray(review)) continue;
    const r = review as Record<string, unknown>;
    if (typeof r.channel !== "string" || !/^[a-z0-9_]{4,25}$/.test(r.channel)) continue;
    if (seen.has(r.channel)) return UNKNOWN_BROADCAST;
    seen.add(r.channel);
    if (r.scope === "tournament") {
      const reviewed = typeof r.reviewedAt === "string" ? Date.parse(r.reviewedAt) : NaN;
      if (r.method !== "human-video" || typeof r.tournament !== "string" || !r.tournament.trim() || r.tournament.length > 100 || /[\x00-\x1f\x7f]/.test(r.tournament) || !Number.isFinite(reviewed) || reviewed > now || now - reviewed >= REVIEW_TTL) continue;
      const match = projectReviewedBroadcast(review, feed, now);
      const matchVerified = match.state === "verified" && match.tournament === r.tournament.trim();
      channels.push({ channel: r.channel, tournament: r.tournament.trim(), teams: matchVerified ? match.teams : null, seriesId: matchVerified ? match.seriesId : null, expiresAt: new Date(reviewed + REVIEW_TTL).toISOString(), ...(matchVerified ? { matchExpiresAt: match.expiresAt } : {}) });
    } else {
      const result = projectReviewedBroadcast(review, feed, now);
      if (result.state === "verified") channels.push(result);
    }
  }
  return channels.length ? { state: "verified", channels } : UNKNOWN_BROADCAST;
}

/** Twitch reports channel and title only; no match or video content is asserted. */
export function projectReportedBroadcast(input: unknown, now: number): BroadcastChoices {
  if (!input || typeof input !== "object" || Array.isArray(input)) return UNKNOWN_BROADCAST;
  const value = input as Record<string, unknown>;
  const expires = typeof value.expiresAt === "string" ? Date.parse(value.expiresAt) : NaN;
  const observed = typeof value.observedAt === "string" ? Date.parse(value.observedAt) : NaN;
  if (value.state !== "reported" || !Array.isArray(value.channels) || value.channels.length < 1 || value.channels.length > 4 || !Number.isFinite(observed) || observed > now || !Number.isFinite(expires) || expires <= now || expires > observed + 60_000) return UNKNOWN_BROADCAST;
  const allowed = new Set(["esl_dota2", "esl_dota2ember", "esl_dota2storm", "esl_dota2earth"]);
  const seen = new Set<string>();
  const channels: BroadcastChannel[] = [];
  for (const item of value.channels) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return UNKNOWN_BROADCAST;
    const channel = (item as Record<string, unknown>).channel;
    if (typeof channel !== "string" || !allowed.has(channel) || seen.has(channel)) return UNKNOWN_BROADCAST;
    seen.add(channel);
    channels.push({ channel, tournament: "DreamLeague Season 30", teams: null, seriesId: null, expiresAt: value.expiresAt as string });
  }
  return { state: "reported", channels };
}
