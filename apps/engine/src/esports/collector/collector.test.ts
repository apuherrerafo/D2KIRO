import { expect, test } from "bun:test";
import { createLiveCollector } from "./collector";
import { RAW_F02, envelope } from "../adapters/raw/steam";
import { leagueId, utcTimestamp } from "../contracts";

test("un ciclo centralizado consulta Steam una vez, persiste sólo profesionales y adapta el intervalo", async () => {
  let calls = 0;
  const saved: string[] = [];
  const collector = createLiveCollector({
    fetchSteam: async () => { calls++; return { ok: true, text: envelope({ match_id: 99, league_id: 7, ...JSON.parse(RAW_F02).result.games[0] }) }; },
    discovery: { refreshIfDue: async () => ({ valve: "updated", openDota: "updated", newProfessional: [], discrepancies: 0 }), classify: () => ({ leagueId: leagueId(7), classification: "professional", basis: "valve_tier" }) },
    persist: { save: async (matches) => { saved.push(...matches.professional.map((entry) => entry.snapshot.steamMatchId)); } },
    now: () => new Date("2030-01-02T12:20:00Z"),
  });
  const report = await collector.poll();
  expect(calls).toBe(1);
  expect(saved).toEqual(["7770000001"]);
  expect(report.nextPollMs).toBe(30_000);
});

test("un fallo se recupera y la ausencia posterior no se interpreta como final", async () => {
  let attempt = 0;
  const collector = createLiveCollector({
    fetchSteam: async () => (++attempt === 1 ? { ok: false, code: "network" as const } : { ok: true, text: '{"result":{"games":[]}}' }),
    discovery: { refreshIfDue: async () => ({ valve: "not_due", openDota: "not_due", newProfessional: [], discrepancies: 0 }), classify: () => ({ leagueId: leagueId(1), classification: "pending", basis: "no_catalog" }) },
    persist: { save: async () => {} },
    now: () => new Date(utcTimestamp("2030-01-02T12:20:00Z")),
  });
  expect((await collector.poll()).status).toBe("failed");
  const recovered = await collector.poll();
  expect(recovered.status).toBe("ok");
  expect(recovered.professional).toBe(0);
  expect(recovered.nextPollMs).toBe(60_000);
});
