import { desc, eq } from "drizzle-orm";
import { esportsMatches, esportsPlayerSnapshots, esportsSnapshots } from "../../db/schema";

/** Read-only internal projection of the collector's sanitized SQLite data. */
export function createEsportsLiveRoutes(db: any) {
  const freshness = (at: string | undefined) => !at ? "absent" : Date.now() - Date.parse(at) > 120_000 ? "stale" : "available";
  return {
    list() {
      const matches = db.select().from(esportsMatches).orderBy(desc(esportsMatches.lastObservedAt)).all();
      const project = (match: any) => {
        const latest = db.select().from(esportsSnapshots).where(eq(esportsSnapshots.steamMatchId, match.steamMatchId)).orderBy(desc(esportsSnapshots.acquiredAt)).get();
        return { ...match, dataStatus: freshness(match.lastObservedAt), latest: latest ? { ...latest, presentation: parsePresentation(latest.presentationJson) } : null };
      };
      return Response.json({ status: matches.length ? "available" : "absent", tournaments: [...new Set(matches.map((m: any) => m.leagueId))].map((leagueId) => ({ leagueId })), matches: matches.map(project) });
    },
    match(id: string) {
      const match = db.select().from(esportsMatches).where(eq(esportsMatches.steamMatchId, id)).get();
      if (!match) return Response.json({ status: "absent", error: "match_not_found" }, { status: 404 });
      const snapshots = db.select().from(esportsSnapshots).where(eq(esportsSnapshots.steamMatchId, id)).orderBy(desc(esportsSnapshots.acquiredAt)).all();
      const latest = snapshots[0];
      const players = latest ? db.select().from(esportsPlayerSnapshots).where(eq(esportsPlayerSnapshots.steamMatchId, id)).all().filter((p: any) => p.acquiredAt === latest.acquiredAt) : [];
      const absent = { status: "absent", data: null };
      return Response.json({ status: freshness(match.lastObservedAt), match, latest: latest ? { ...latest, presentation: parsePresentation(latest.presentationJson), players } : null, timeline: snapshots.reverse(), teams: absent, picks: absent, bans: absent, calendar: absent, result: absent, streams: absent });
    },
  };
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
      availability: availabilityOf(parsed.availability),
      declaredStreamDelaySeconds: numberOf(parsed.declaredStreamDelaySeconds),
    });
  } catch { return null; }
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
