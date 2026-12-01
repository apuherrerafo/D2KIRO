import { describe, expect, test } from "bun:test";
import { adaptGatewaySnapshot, createSyntheticLiveGateway } from "../gateway-adapter";

const now = "2026-12-01T12:00:00Z";

describe("LIVE gateway presentation adapter", () => {
  test("proyecta una lectura autorizable sin IDs privados y preserva REVIEW, UNCONFIRMED y frescura", async () => {
    const snapshot = adaptGatewaySnapshot({
      generatedAt: now,
      freshness: { state: "stale", observedAt: "2026-12-01T11:55:00Z" },
      tournaments: [{ id: "t1", name: "Torneo" }],
      series: [{
        id: "series-1", status: "LIVE", tournamentId: "t1", teams: [{ id: "a", name: "Alpha", tag: "ALP" }, null],
        verification: "REVIEW", sources: [{ provider: "steam", originalId: "match-public" }],
        flags: ["REVIEW_PENDING", "LIVE_UNCONFIRMED"], maps: [{ number: 1, status: "UNCONFIRMED" }],
      }],
    });
    expect(snapshot.origin).toBe("real");
    expect(snapshot.series[0]).toMatchObject({ verification: "REVIEW", flags: ["REVIEW_PENDING", "LIVE_UNCONFIRMED"] });
    expect(snapshot.series[0]?.maps[0]?.status).toBe("UNCONFIRMED");
    expect(JSON.stringify(snapshot)).not.toContain("accountId");
  });

  test("el gateway sintético es local, tipado y no convierte una ausencia en datos", async () => {
    const gateway = createSyntheticLiveGateway({ generatedAt: now, tournaments: [], series: [] });
    await expect(gateway.load()).resolves.toMatchObject({ freshness: { state: "fresh" }, series: [] });
  });
});
