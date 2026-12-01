export { classifyLeague, PROFESSIONAL_MIN_TIER } from "./classify";
export type { LeagueSources } from "./classify";
export { createFetchText } from "./fetch";
export type { FetchFailure, FetchLimits, FetchOutcome, FetchText } from "./fetch";
export {
  createLeagueDiscovery,
  LeagueDiscovery,
  MIN_OPENDOTA_INTERVAL_MS,
  MIN_VALVE_INTERVAL_MS,
  OPENDOTA_LEAGUES_URL,
  VALVE_LEAGUES_URL,
} from "./league-discovery";
export type { DiscoveryOptions, RefreshReport, SourceFailure, SourceReport, SourceStatus } from "./league-discovery";
