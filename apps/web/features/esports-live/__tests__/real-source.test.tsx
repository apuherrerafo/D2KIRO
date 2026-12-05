import "@/test-support/happy-dom";
import { describe, expect, test } from "bun:test";
import { loadRealSnapshot } from "../source";

const responseFor = (matches: unknown[]) => (async () => Response.json({ matches })) as unknown as typeof fetch;
const observed = { steamMatchId: "9007199254740993", dataStatus: "available", latest: { acquiredAt: "2026-12-04T10:00:00.000Z", gameTimeSeconds: 135, radiantScore: 12, direScore: 4, presentation: { teams: { radiant: { name: "Team A" }, dire: { name: "Team B" } }, seriesWins: { radiant: 1, dire: 0 }, bestOf: 3 } } };
const NOW = Date.parse(observed.latest.acquiredAt) + 30_000;

describe("proyección real de LIVE", () => {
  test("usa la hora observada y no confunde kills del mapa con el marcador de serie", async () => {
    const result = await loadRealSnapshot(responseFor([observed]), NOW);
    expect(result.generatedAt).toBe(observed.latest.acquiredAt);
    expect(result.series[0]).toMatchObject({ id: observed.steamMatchId, score: [1, 0], mapClockSec: 135, flags: ["LIVE_UNCONFIRMED"], maps: [], streamUrl: null });
    expect(result.series[0]?.teams.map((team) => team?.name)).toEqual(["Team A", "Team B"]);
  });

  test("un dato viejo o sin fecha válida nunca se etiqueta como vivo confirmado", async () => {
    const result = await loadRealSnapshot(responseFor([{ ...observed, dataStatus: "stale" }, { ...observed, steamMatchId: "42", latest: { ...observed.latest, acquiredAt: "invalid" } }, { ...observed, steamMatchId: "43", latest: { ...observed.latest, acquiredAt: new Date(NOW - 90_000).toISOString() } }, { ...observed, steamMatchId: "44", latest: { ...observed.latest, acquiredAt: new Date(NOW + 1).toISOString() } }]), NOW);
    expect(result.series).toEqual([]);
  });

  test("la lectura completa caduca según la observación válida más antigua", async () => {
    const newer = { ...observed, steamMatchId: "42", latest: { ...observed.latest, acquiredAt: new Date(NOW - 1_000).toISOString() } };
    const result = await loadRealSnapshot(responseFor([newer, observed]), NOW);
    expect(result.series).toHaveLength(2);
    expect(result.generatedAt).toBe(observed.latest.acquiredAt);
  });

  test("descarta identidades malformadas y deja desconocidos los valores numéricos inválidos", async () => {
    const result = await loadRealSnapshot(responseFor([{ ...observed, steamMatchId: "bad/id" }, { ...observed, latest: { ...observed.latest, gameTimeSeconds: 1.5, presentation: { seriesWins: { radiant: -1, dire: 2 } } } }]), NOW);
    expect(result.series).toHaveLength(1);
    expect(result.series[0]).toMatchObject({ score: null, mapClockSec: null, currentMap: null, teams: [null, null] });
  });

  test("una fuente vacía permanece vacía y una respuesta inválida no se sustituye por una demo", async () => {
    expect((await loadRealSnapshot(responseFor([]))).series).toEqual([]);
    await expect(loadRealSnapshot((async () => Response.json({ matches: null })) as unknown as typeof fetch)).rejects.toThrow("live_projection_invalid");
  });
});
