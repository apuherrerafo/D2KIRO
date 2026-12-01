// Adaptador puro del catálogo de ligas de Valve (GetLeagueInfoList, endpoint de dota2.com no documentado):
// texto crudo + hora de adquisición → ValveLeague[] y rechazos. Conserva league_id y tier tal cual; una entrada sin
// tier legible no se clasifica y se rechaza (la liga queda desconocida, nunca asumida amateur).
import { leagueId } from "../contracts";
import type { UtcTimestamp, ValveLeague } from "../contracts";
import { parseRawJson } from "./raw-json";
import type { Reject, Rejection } from "./rejection";
import { compact, count, duplicatedKeys, isRecord, recordItems, text, unixTimestamp } from "./values";

export interface ValveLeaguesAdaptation {
  readonly acquiredAt: UtcTimestamp;
  readonly leagues: readonly ValveLeague[];
  // Entradas que traía la respuesta (válidas o no): sirve para medir qué fracción quedó rechazada.
  readonly received: number;
  readonly rejections: readonly Rejection[];
}

export function adaptValveLeagueInfoList(rawText: string, acquiredAt: UtcTimestamp): ValveLeaguesAdaptation {
  const leagues: ValveLeague[] = [];
  const rejections: Rejection[] = [];
  const reject: Reject = (code, path) => {
    rejections.push({ code, path });
  };
  const done = (received: number): ValveLeaguesAdaptation => ({ acquiredAt, leagues, received, rejections });

  const parsed = parseRawJson(rawText);
  if (!parsed.ok) {
    reject("invalid_json", "$");
    return done(0);
  }
  const infos = isRecord(parsed.value) ? parsed.value.infos : undefined;
  if (!Array.isArray(infos)) {
    reject("invalid_shape", "$.infos");
    return done(0);
  }
  const repeated = duplicatedKeys(infos, (record) => (typeof record.league_id === "number" && Number.isSafeInteger(record.league_id) && record.league_id > 0 ? String(record.league_id) : undefined));
  for (const { record, path } of recordItems(infos, "$.infos", reject)) {
    const id = record.league_id;
    if (typeof id !== "number" || !Number.isSafeInteger(id) || id <= 0) {
      reject("invalid_id", `${path}.league_id`);
    } else if (repeated.has(String(id))) {
      reject("duplicate_id", `${path}.league_id`);
    } else {
      const tier = count(record, "tier", path, reject);
      if (tier === undefined) {
        if (record.tier === undefined || record.tier === null) reject("invalid_tier", `${path}.tier`);
      } else {
        leagues.push(
          compact<ValveLeague>({
            leagueId: leagueId(id),
            name: text(record, "name", path, reject),
            tier,
            region: count(record, "region", path, reject),
            totalPrizePool: count(record, "total_prize_pool", path, reject),
            status: count(record, "status", path, reject),
            mostRecentActivity: unixTimestamp(record, "most_recent_activity", path, reject),
            startAt: unixTimestamp(record, "start_timestamp", path, reject),
            endAt: unixTimestamp(record, "end_timestamp", path, reject),
          }),
        );
      }
    }
  }
  return done(infos.length);
}
