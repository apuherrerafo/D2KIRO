import { expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { drizzle } from "drizzle-orm/bun-sqlite";
import { esportsMatches, esportsPlayerSnapshots, esportsSnapshots } from "../../db/schema";
import { createEsportsLiveRoutes } from "./esports-live";

function createTestDb() {
  const sqlite = new Database(":memory:");
  sqlite.exec(`
    CREATE TABLE esports_matches (steam_match_id TEXT PRIMARY KEY, league_id INTEGER NOT NULL, first_observed_at TEXT NOT NULL, last_observed_at TEXT NOT NULL);
    CREATE TABLE esports_snapshots (steam_match_id TEXT NOT NULL, acquired_at TEXT NOT NULL, game_time_seconds REAL, radiant_score INTEGER, dire_score INTEGER, radiant_net_worth INTEGER, dire_net_worth INTEGER, presentation_json TEXT, PRIMARY KEY (steam_match_id, acquired_at));
    CREATE TABLE esports_player_snapshots (steam_match_id TEXT NOT NULL, acquired_at TEXT NOT NULL, side TEXT NOT NULL, player_slot INTEGER NOT NULL, hero_id INTEGER, kills INTEGER, deaths INTEGER, assists INTEGER, last_hits INTEGER, denies INTEGER, level INTEGER, gold_per_min INTEGER, xp_per_min INTEGER, net_worth INTEGER, gold INTEGER, PRIMARY KEY (steam_match_id, acquired_at, side, player_slot));
  `);
  return drizzle(sqlite, { schema: { esportsMatches, esportsSnapshots, esportsPlayerSnapshots } });
}

test("la proyección LIVE entrega telemetría compacta y nunca expone account ids", async () => {
  const db = createTestDb();
  const acquiredAt = new Date().toISOString();
  db.insert(esportsMatches).values({ steamMatchId: "9001", leagueId: 42, firstObservedAt: acquiredAt, lastObservedAt: acquiredAt }).run();
  db.insert(esportsSnapshots).values({
    steamMatchId: "9001",
    acquiredAt,
    gameTimeSeconds: 1234,
    radiantScore: 18,
    direScore: 12,
    radiantNetWorth: 50_000,
    direNetWorth: 44_000,
    presentationJson: JSON.stringify({
      teams: { radiant: { name: "Radiant" }, dire: { name: "Dire" } },
      bestOf: 3,
      draft: {
        scoreboard: { picks: { radiant: [1, 2], dire: [3] }, bans: { radiant: [4], dire: [5] } },
        playerHeroes: [{ accountId: "should-never-leak", heroId: 1 }],
      },
    }),
  }).run();
  db.insert(esportsPlayerSnapshots).values({ steamMatchId: "9001", acquiredAt, side: "radiant", playerSlot: 0, heroId: 1, kills: 4, deaths: 2, assists: 7, lastHits: 80, denies: 4, level: 12, goldPerMin: 420, xpPerMin: 510, netWorth: 12_000, gold: 300 }).run();

  const response = createEsportsLiveRoutes(db, { status: "ready" }).match("9001");
  const body = await response.json() as Record<string, unknown>;
  const serialized = JSON.stringify(body);

  expect(response.status).toBe(200);
  expect(serialized).not.toContain("should-never-leak");
  expect(body).toMatchObject({
    latest: {
      gameTimeSeconds: 1234,
      radiantScore: 18,
      direScore: 12,
      radiantNetWorth: 50_000,
      direNetWorth: 44_000,
      presentation: { draft: { picks: { radiant: [1, 2], dire: [3] }, bans: { radiant: [4], dire: [5] } } },
      players: [{ side: "radiant", playerSlot: 0, heroId: 1, kills: 4, netWorth: 12_000 }],
    },
  });
});

test("un collector apagado se declara no disponible en vez de simular un calendario vacío", async () => {
  const db = createTestDb();
  const response = createEsportsLiveRoutes(db, { status: "disabled" }).list();
  expect(await response.json()).toMatchObject({ status: "unavailable", collector: { status: "disabled" }, matches: [] });
});
