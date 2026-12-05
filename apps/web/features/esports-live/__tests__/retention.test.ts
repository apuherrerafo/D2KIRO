import "@/test-support/happy-dom";

import { afterEach, describe, expect, test } from "bun:test";
import { SYNTHETIC_SNAPSHOT } from "../fixtures";
import { clearRetained, loadRetained, RETENTION_KEY, RETENTION_MAX, RETENTION_TTL_MS, retainedAgeMinutes, saveRetained } from "../retention";
import type { Series } from "../types";

const NOW = 1_800_000_000_000;
const LIVE = SYNTHETIC_SNAPSHOT.series.find((series) => series.id === "s-live-1") as Series;
const TOURNAMENTS = SYNTHETIC_SNAPSHOT.tournaments;

afterEach(clearRetained);

describe("retención del detalle", () => {
  test("nunca guarda el fixture sintético", () => {
    saveRetained(LIVE, TOURNAMENTS, "synthetic", NOW);
    expect(sessionStorage.getItem(RETENTION_KEY)).toBeNull();
    expect(loadRetained(LIVE.id, NOW)).toBeNull();
  });

  test("una serie real retenida vuelve degradada: nunca en vivo, sin transmisión y con aviso de dato viejo", () => {
    saveRetained({ ...LIVE, streamUrl: "https://www.twitch.tv/x" }, TOURNAMENTS, "real", NOW);
    const retained = loadRetained(LIVE.id, NOW + 60_000);
    expect(retained).not.toBeNull();
    expect(retained?.series.maps.some((map) => map.status === "LIVE")).toBe(false);
    expect(retained?.series.status).toBe("UNCONFIRMED");
    expect(retained?.series.maps.find((map) => map.number === 2)?.status).toBe("UNCONFIRMED");
    expect(retained?.series.flags).toContain("STALE_LIVE");
    expect(retained?.series.streamUrl).toBeNull();
    expect(retained?.tournaments).toEqual([{ id: "sm", name: "Synthetic Masters" }]);
  });

  test("caduca a los 30 minutos y rechaza marcas de tiempo del futuro", () => {
    saveRetained(LIVE, TOURNAMENTS, "real", NOW);
    expect(loadRetained(LIVE.id, NOW + RETENTION_TTL_MS)).toBeNull();
    clearRetained();
    saveRetained(LIVE, TOURNAMENTS, "real", NOW + 10 * 60_000);
    expect(loadRetained(LIVE.id, NOW)).toBeNull();
  });

  test("guarda como máximo 5 series, la más reciente primero", () => {
    for (let index = 0; index < RETENTION_MAX + 2; index += 1) saveRetained({ ...LIVE, id: `r-${index}` }, TOURNAMENTS, "real", NOW + index);
    const stored = JSON.parse(sessionStorage.getItem(RETENTION_KEY) ?? "[]") as Array<{ id: string }>;
    expect(stored.map((entry) => entry.id)).toEqual(["r-6", "r-5", "r-4", "r-3", "r-2"]);
  });

  test("un almacenamiento corrupto o manipulado no rompe la vista y no deja pasar un logo arbitrario", () => {
    sessionStorage.setItem(RETENTION_KEY, "{no es json");
    expect(loadRetained(LIVE.id, NOW)).toBeNull();
    const tampered = { ...LIVE, teams: [{ id: "x", name: "X", tag: "X", logoUrl: "https://evil.example/x.png" }, null] };
    sessionStorage.setItem(RETENTION_KEY, JSON.stringify([{ id: LIVE.id, savedAtMs: NOW, series: tampered, tournaments: [] }]));
    expect(loadRetained(LIVE.id, NOW)?.series.teams[0]?.logoUrl).toBeNull();
    sessionStorage.setItem(RETENTION_KEY, JSON.stringify([{ id: LIVE.id, savedAtMs: NOW, series: { ...LIVE, maps: "x" }, tournaments: [] }]));
    expect(loadRetained(LIVE.id, NOW)).toBeNull();
  });

  test("la antigüedad mostrada es al menos 1 minuto", () => {
    expect(retainedAgeMinutes(NOW, NOW)).toBe(1);
    expect(retainedAgeMinutes(NOW, NOW + 12 * 60_000)).toBe(12);
  });
});
