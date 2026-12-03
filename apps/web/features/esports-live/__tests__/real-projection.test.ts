import { afterEach, expect, test } from "bun:test";
import { LiveSourceUnavailableError, loadRealSnapshot } from "../source";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("la misma proyección del collector conserva scoreboard, picks y bans sin inventar el orden del mapa", async () => {
  globalThis.fetch = (async () => Response.json({
    matches: [{
      steamMatchId: "9001",
      leagueId: 42,
      firstObservedAt: "2030-01-02T12:00:00Z",
      dataStatus: "available",
      latest: {
        gameTimeSeconds: 1234,
        radiantScore: 18,
        direScore: 12,
        radiantNetWorth: 50_000,
        direNetWorth: 44_000,
        presentation: {
          teams: { radiant: { name: "Radiant" }, dire: { name: "Dire" } },
          bestOf: 3,
          seriesWins: { radiant: 1, dire: 0 },
          draft: { picks: { radiant: [1, 2], dire: [3] }, bans: { radiant: [4], dire: [5] } },
        },
        players: [{ side: "radiant", playerSlot: 0, heroId: 1, kills: 4, deaths: 2, assists: 7, goldPerMin: 420, xpPerMin: 510, netWorth: 12_000 }],
      },
    }],
  })) as unknown as typeof fetch;

  const snapshot = await loadRealSnapshot();
  const series = snapshot.series[0];
  const map = series?.maps[0];

  expect(snapshot.origin).toBe("real");
  expect(snapshot.tournaments).toEqual([{ id: "steam-league-42", name: "Liga de Valve #42" }]);
  expect(series).toMatchObject({ id: "9001", status: "LIVE", score: [1, 0], flags: ["MAP_INDEX_UNKNOWN"] });
  expect(map).toMatchObject({ numberKnown: false, kills: [18, 12], netWorthLead: 6_000, draftComplete: false });
  expect(map?.draft).toEqual(expect.arrayContaining([expect.objectContaining({ order: null, side: 0, action: "pick", heroId: 1 })]));
  expect(map?.players).toEqual([expect.objectContaining({ player: "Jugador · slot 0", hero: "Héroe #1", kills: 4, netWorth: 12_000 })]);
});

test("una lectura atrasada conserva el marcador pero lo marca como no confirmado", async () => {
  globalThis.fetch = (async () => Response.json({
    matches: [{ steamMatchId: "9002", dataStatus: "stale", latest: { presentation: {}, players: [] } }],
  })) as unknown as typeof fetch;

  const snapshot = await loadRealSnapshot();
  expect(snapshot.series[0]?.flags).toEqual(expect.arrayContaining(["STALE_LIVE", "MAP_INDEX_UNKNOWN"]));
  expect(snapshot.series[0]?.maps[0]).toMatchObject({ status: "UNCONFIRMED" });
});

test("un collector no habilitado no se convierte en un estado vacío", async () => {
  globalThis.fetch = (async () => Response.json({ status: "unavailable", collector: { status: "disabled" }, matches: [] })) as unknown as typeof fetch;
  await expect(loadRealSnapshot()).rejects.toBeInstanceOf(LiveSourceUnavailableError);
});
