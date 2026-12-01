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

function parsePresentation(value: unknown): unknown {
  if (typeof value !== "string") return null;
  try { return JSON.parse(value); } catch { return null; }
}
