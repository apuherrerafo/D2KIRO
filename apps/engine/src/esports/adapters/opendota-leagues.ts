// Adaptador puro de /leagues de OpenDota: texto crudo → OpenDotaLeague[] y rechazos. Su tier es texto
// (professional, premium, amateur, excluded) y puede venir nulo: entonces se omite. No es fuente independiente de
// Valve, sirve de respaldo y para detectar discrepancias.
import { leagueId } from "../contracts";
import type { OpenDotaLeague, OpenDotaLeagueTier, UtcTimestamp } from "../contracts";
import { parseRawJson } from "./raw-json";
import type { Reject, Rejection } from "./rejection";
import { compact, duplicatedKeys, recordItems, text } from "./values";

export interface OpenDotaLeaguesAdaptation {
  readonly acquiredAt: UtcTimestamp;
  readonly leagues: readonly OpenDotaLeague[];
  readonly received: number;
  readonly rejections: readonly Rejection[];
}

const TIERS: ReadonlySet<unknown> = new Set(["professional", "premium", "amateur", "excluded"]);

export function adaptOpenDotaLeagues(rawText: string, acquiredAt: UtcTimestamp): OpenDotaLeaguesAdaptation {
  const leagues: OpenDotaLeague[] = [];
  const rejections: Rejection[] = [];
  const reject: Reject = (code, path) => {
    rejections.push({ code, path });
  };
  const done = (received: number): OpenDotaLeaguesAdaptation => ({ acquiredAt, leagues, received, rejections });

  const parsed = parseRawJson(rawText);
  if (!parsed.ok) {
    reject("invalid_json", "$");
    return done(0);
  }
  if (!Array.isArray(parsed.value)) {
    reject("invalid_shape", "$");
    return done(0);
  }
  const repeated = duplicatedKeys(parsed.value, (record) => (typeof record.leagueid === "number" && Number.isSafeInteger(record.leagueid) && record.leagueid > 0 ? String(record.leagueid) : undefined));
  for (const { record, path } of recordItems(parsed.value, "$", reject)) {
    const id = record.leagueid;
    if (typeof id !== "number" || !Number.isSafeInteger(id) || id <= 0) {
      reject("invalid_id", `${path}.leagueid`);
    } else if (repeated.has(String(id))) {
      reject("duplicate_id", `${path}.leagueid`);
    } else {
      const tier = record.tier;
      const known = TIERS.has(tier);
      if (tier !== undefined && tier !== null && !known) reject("invalid_tier", `${path}.tier`);
      leagues.push(
        compact<OpenDotaLeague>({
          leagueId: leagueId(id),
          name: text(record, "name", path, reject),
          tier: known ? (tier as OpenDotaLeagueTier) : undefined,
        }),
      );
    }
  }
  return done(parsed.value.length);
}
