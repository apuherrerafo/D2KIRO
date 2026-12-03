import { desc, eq } from "drizzle-orm";
import { esportsMatches, esportsPlayerSnapshots, esportsSnapshots } from "../../db/schema";

export type LiveCollectorAvailability = { status: "ready" | "disabled" | "unconfigured" };

/** Route-local operational signal. It reveals no credential and does not import collector internals. */
function collectorAvailability(env: Readonly<Record<string, string | undefined>> = process.env): LiveCollectorAvailability {
  if (env.D2KIRO_LIVE_COLLECTOR !== "on") return { status: "disabled" };
  return env.STEAM_WEB_API_KEY ? { status: "ready" } : { status: "unconfigured" };
}

/** Read-only internal projection of the collector's sanitized SQLite data. */
export function createEsportsLiveRoutes(db: any, collector: LiveCollectorAvailability = collectorAvailability()) {
  const freshness = (at: string | undefined) => !at ? "absent" : Date.now() - Date.parse(at) > 120_000 ? "stale" : "available";
  return {
    list() {
      const matches = db.select().from(esportsMatches).orderBy(desc(esportsMatches.lastObservedAt)).all();
      const project = (match: any) => {
        const latest = db.select().from(esportsSnapshots).where(eq(esportsSnapshots.steamMatchId, match.steamMatchId)).orderBy(desc(esportsSnapshots.acquiredAt)).get();
        const players = latest ? db.select().from(esportsPlayerSnapshots).where(eq(esportsPlayerSnapshots.steamMatchId, match.steamMatchId)).all().filter((player: any) => player.acquiredAt === latest.acquiredAt) : [];
        return { ...match, dataStatus: freshness(match.lastObservedAt), latest: latest ? { ...projectSnapshot(latest), players: players.map(projectPlayer) } : null };
      };
      const status = matches.length ? "available" : collector.status === "ready" ? "absent" : "unavailable";
      return Response.json({ status, collector, tournaments: [...new Set(matches.map((m: any) => m.leagueId))].map((leagueId) => ({ leagueId })), matches: matches.map(project) });
    },
    match(id: string) {
      const match = db.select().from(esportsMatches).where(eq(esportsMatches.steamMatchId, id)).get();
      if (!match) return Response.json({ status: collector.status === "ready" ? "absent" : "unavailable", collector, error: "match_not_found" }, { status: 404 });
      const snapshots = db.select().from(esportsSnapshots).where(eq(esportsSnapshots.steamMatchId, id)).orderBy(desc(esportsSnapshots.acquiredAt)).all();
      const latest = snapshots[0];
      const players = latest ? db.select().from(esportsPlayerSnapshots).where(eq(esportsPlayerSnapshots.steamMatchId, id)).all().filter((p: any) => p.acquiredAt === latest.acquiredAt) : [];
      const absent = { status: "absent", data: null };
      return Response.json({ status: freshness(match.lastObservedAt), collector, match, latest: latest ? { ...projectSnapshot(latest), players: players.map(projectPlayer) } : null, timeline: snapshots.reverse().map(projectSnapshot), teams: absent, picks: absent, bans: absent, calendar: absent, result: absent, streams: absent });
    },
  };
}

/** The database may retain operational fields; this is the sole public projection boundary. */
function projectSnapshot(snapshot: Record<string, unknown>) {
  return compact({
    steamMatchId: textOf(snapshot.steamMatchId),
    acquiredAt: textOf(snapshot.acquiredAt),
    gameTimeSeconds: numberOf(snapshot.gameTimeSeconds),
    radiantScore: numberOf(snapshot.radiantScore),
    direScore: numberOf(snapshot.direScore),
    radiantNetWorth: numberOf(snapshot.radiantNetWorth),
    direNetWorth: numberOf(snapshot.direNetWorth),
    presentation: parsePresentation(snapshot.presentationJson),
  });
}

function projectPlayer(player: Record<string, unknown>) {
  return compact({
    side: player.side === "radiant" || player.side === "dire" ? player.side : undefined,
    playerSlot: numberOf(player.playerSlot),
    heroId: numberOf(player.heroId),
    kills: numberOf(player.kills),
    deaths: numberOf(player.deaths),
    assists: numberOf(player.assists),
    lastHits: numberOf(player.lastHits),
    denies: numberOf(player.denies),
    level: numberOf(player.level),
    goldPerMin: numberOf(player.goldPerMin),
    xpPerMin: numberOf(player.xpPerMin),
    netWorth: numberOf(player.netWorth),
    gold: numberOf(player.gold),
  });
}

/** The collector table is an internal boundary too: expose only its compact public projection. */
function parsePresentation(value: unknown): unknown {
  if (typeof value !== "string") return null;
  try {
    const parsed: unknown = JSON.parse(value);
    if (!isRecord(parsed)) return null;
    return compact({
      teams: teamsOf(parsed.teams),
      bestOf: parsed.bestOf === 3 || parsed.bestOf === 5 ? parsed.bestOf : undefined,
      seriesWins: scoreOf(parsed.seriesWins),
      draft: draftOf(parsed.draft),
      availability: availabilityOf(parsed.availability),
      declaredStreamDelaySeconds: numberOf(parsed.declaredStreamDelaySeconds),
    });
  } catch { return null; }
}

function draftOf(value: unknown): Record<string, unknown> | undefined {
  if (!isRecord(value) || !isRecord(value.scoreboard)) return undefined;
  const picks = sidesOf(value.scoreboard.picks);
  const bans = sidesOf(value.scoreboard.bans);
  return picks === undefined && bans === undefined ? undefined : compact({ picks, bans });
}

function sidesOf(value: unknown): Record<string, readonly number[]> | undefined {
  if (!isRecord(value)) return undefined;
  const radiant = heroIdsOf(value.radiant);
  const dire = heroIdsOf(value.dire);
  return radiant === undefined && dire === undefined ? undefined : compact({ radiant, dire }) as Record<string, readonly number[]>;
}

function heroIdsOf(value: unknown): readonly number[] | undefined {
  if (!Array.isArray(value) || value.length > 20) return undefined;
  const ids = value.filter((entry): entry is number => Number.isSafeInteger(entry) && entry > 0 && entry <= 10_000);
  return ids.length === value.length ? ids : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function compact(values: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined));
}

function textOf(value: unknown): string | undefined {
  return typeof value === "string" && value.length <= 160 ? value : undefined;
}

function numberOf(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function scoreOf(value: unknown): Record<string, number> | undefined {
  if (!isRecord(value)) return undefined;
  const radiant = numberOf(value.radiant);
  const dire = numberOf(value.dire);
  return radiant === undefined || dire === undefined ? undefined : { radiant, dire };
}

function teamsOf(value: unknown): Record<string, Record<string, string>> | undefined {
  if (!isRecord(value)) return undefined;
  const team = (side: "radiant" | "dire") => {
    const candidate = value[side];
    if (!isRecord(candidate)) return undefined;
    const name = textOf(candidate.name);
    const externalId = textOf(candidate.externalId);
    return name === undefined ? undefined : compact({ name, externalId }) as Record<string, string>;
  };
  const radiant = team("radiant");
  const dire = team("dire");
  return radiant === undefined && dire === undefined ? undefined : compact({ radiant, dire }) as Record<string, Record<string, string>>;
}

function availabilityOf(value: unknown): Record<string, string> | undefined {
  if (!isRecord(value)) return undefined;
  const status = textOf(value.status);
  const reason = textOf(value.reason);
  return status === undefined ? undefined : compact({ status, reason }) as Record<string, string>;
}
