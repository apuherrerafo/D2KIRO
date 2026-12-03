import type { db as defaultDb } from "../../db/client";
import { lt } from "drizzle-orm";
import { esportsMatches, esportsPlayerSnapshots, esportsSnapshots } from "../../db/schema";
import type { ResolverOutput } from "../resolver";
import type { LivePersistence } from "./collector";

type Database = typeof defaultDb;

/** Stores compact public observations. It intentionally does not store AccountId, items, positions, or raw JSON. */
export function createLivePersistence(db: Database, retentionDays = 14): LivePersistence {
  let lastPrunedAt = 0;
  return {
    async save(output: ResolverOutput): Promise<void> {
      db.transaction((tx) => {
        for (const { snapshot } of output.professional) {
          const id = snapshot.steamMatchId as string;
          const at = snapshot.acquiredAt as string;
          tx.insert(esportsMatches).values({ steamMatchId: id, leagueId: snapshot.leagueId as number, firstObservedAt: at, lastObservedAt: at })
            .onConflictDoUpdate({ target: esportsMatches.steamMatchId, set: { lastObservedAt: at, leagueId: snapshot.leagueId as number } }).run();
          // Keep only public scoreboard draft fields. `Draft.playerHeroes` may carry AccountId in memory.
          const presentation = JSON.stringify({ teams: snapshot.teams, bestOf: snapshot.bestOf, seriesWins: snapshot.seriesWins, draft: publicDraft(snapshot.draft), availability: snapshot.availability, declaredStreamDelaySeconds: snapshot.declaredStreamDelaySeconds });
          tx.insert(esportsSnapshots).values({ steamMatchId: id, acquiredAt: at, gameTimeSeconds: snapshot.gameTimeSeconds, radiantScore: snapshot.score?.radiant, direScore: snapshot.score?.dire, radiantNetWorth: snapshot.netWorth?.radiant, direNetWorth: snapshot.netWorth?.dire, presentationJson: presentation })
            .onConflictDoNothing().run();
          for (const [index, stat] of (snapshot.playerStats ?? []).entries()) {
            tx.insert(esportsPlayerSnapshots).values({ steamMatchId: id, acquiredAt: at, side: stat.side, playerSlot: stat.playerSlot ?? index, heroId: stat.heroId, kills: stat.kills, deaths: stat.deaths, assists: stat.assists, lastHits: stat.lastHits, denies: stat.denies, level: stat.level, goldPerMin: stat.goldPerMin, xpPerMin: stat.xpPerMin, netWorth: stat.netWorth, gold: stat.gold })
              .onConflictDoNothing().run();
          }
        }
        const now = Date.now();
        if (now - lastPrunedAt >= 6 * 60 * 60_000) {
          const cutoff = new Date(now - Math.max(1, retentionDays) * 86_400_000).toISOString();
          tx.delete(esportsPlayerSnapshots).where(lt(esportsPlayerSnapshots.acquiredAt, cutoff)).run();
          tx.delete(esportsSnapshots).where(lt(esportsSnapshots.acquiredAt, cutoff)).run();
          tx.delete(esportsMatches).where(lt(esportsMatches.lastObservedAt, cutoff)).run();
          lastPrunedAt = now;
        }
      });
    },
  };
}

function publicDraft(draft: ResolverOutput["professional"][number]["snapshot"]["draft"]) {
  if (!draft?.scoreboard) return undefined;
  return { scoreboard: { picks: draft.scoreboard.picks, bans: draft.scoreboard.bans } };
}
