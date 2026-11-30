import { describe, expect, test } from "bun:test";
import type { LiveSnapshot, Series, Tournament, UtcTimestamp } from "../contracts";
import { pandaScoreId, steamId, utcTimestamp } from "../contracts";
import {
  POLL_AFTER_DISAPPEARANCE,
  POLL_BEFORE_DISAPPEARANCE,
  SERIES_BO3,
  SERIES_NO_TEAMS,
  SNAPSHOT_FULL_SCOREBOARD,
  SYNTHETIC_TOURNAMENT,
  VANISHED_GAME_AVAILABILITY,
} from "../fixtures";
// Garantías de tipos de este archivo (@ts-expect-error): ver TYPE-GUARANTEES.md. `bun test` no las verifica; las
// ejecuta `tsc --noEmit` del motor, y las aserciones de tests/type-guarantees.test.ts las protegen de falsos verdes.
const NORMALIZED = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;
describe("utcTimestamp — constructor de dominio", () => {
  test("acepta la forma normalizada, con y sin fracción, y no la transforma", () => {
    expect(utcTimestamp("2030-01-02T12:00:00Z")).toBe("2030-01-02T12:00:00Z" as UtcTimestamp);
    expect(utcTimestamp("2030-01-02T12:00:00.250Z")).toBe("2030-01-02T12:00:00.250Z" as UtcTimestamp);
    expect(utcTimestamp("2028-02-29T00:00:00Z")).toBe("2028-02-29T00:00:00Z" as UtcTimestamp);
  });
  test("rechaza formas no normalizadas sin convertirlas", () => {
    const invalid = [
      "",
      "2030-01-02",
      "2030-01-02T12:00Z",
      "2030-01-02T12:00:00",
      "2030-01-02T12:00:00+00:00",
      "2030-01-02T12:00:00-05:00",
      "2030-01-02 12:00:00Z",
      "2030-01-02T12:00:00z",
      "2030-01-02T12:00:00.1234Z",
      "30/01/2030",
      "not a date",
    ];
    for (const value of invalid) expect(() => utcTimestamp(value)).toThrow();
  });
  test("rechaza fechas y horas imposibles", () => {
    for (const value of ["2030-02-30T10:00:00Z", "2030-13-01T10:00:00Z", "2030-01-02T25:00:00Z", "2029-02-29T00:00:00Z"]) {
      expect(() => utcTimestamp(value)).toThrow();
    }
  });
  test("rechaza valores que no son string, sin coaccionarlos", () => {
    for (const value of [0, null, undefined, new Date(0)]) expect(() => utcTimestamp(value as unknown as string)).toThrow();
  });
});
describe("UtcTimestamp nominal — campos de fecha de los contratos (verificado sólo por tsc, no por bun test)", () => {
  test("un string plano no es asignable a los campos de fecha", () => {
    // @ts-expect-error acquiredAt exige UtcTimestamp
    const snapshot: LiveSnapshot = { steamMatchId: steamId("1"), acquiredAt: "2030-01-02T12:00:00Z", availability: { status: "unknown" } };
    // @ts-expect-error scheduledAt exige UtcTimestamp
    const series: Series = { id: pandaScoreId("1"), status: "scheduled", scheduledAt: "2030-01-02T12:00:00Z" };
    // @ts-expect-error beginAt exige UtcTimestamp
    const tournamentBegin: Tournament = { id: pandaScoreId("1"), name: "x", beginAt: "2030-01-01T10:00:00Z" };
    // @ts-expect-error endAt exige UtcTimestamp
    const tournamentEnd: Tournament = { id: pandaScoreId("1"), name: "x", endAt: "2030-01-08T22:00:00Z" };
    // Controles positivos: las mismas formas con un UtcTimestamp compilan.
    const at = utcTimestamp("2030-01-02T12:00:00Z");
    const okSnapshot: LiveSnapshot = { steamMatchId: steamId("1"), acquiredAt: at, availability: { status: "unknown" } };
    const okSeries: Series = { id: pandaScoreId("1"), status: "scheduled", scheduledAt: at };
    const okBegin: Tournament = { id: pandaScoreId("1"), name: "x", beginAt: at };
    const okEnd: Tournament = { id: pandaScoreId("1"), name: "x", endAt: at };
    expect([snapshot, series, tournamentBegin, tournamentEnd, okSnapshot, okSeries, okBegin, okEnd]).toHaveLength(8);
  });
  test("los campos opcionales siguen siendo opcionales", () => {
    const series: Series = { id: pandaScoreId("1"), status: "unknown" };
    const tournament: Tournament = { id: pandaScoreId("1"), name: "x" };
    expect("scheduledAt" in series).toBe(false);
    expect("beginAt" in tournament).toBe(false);
    expect("endAt" in tournament).toBe(false);
  });
});
describe("fixtures — todos los timestamps están normalizados", () => {
  test("campos de fecha de series, torneo y snapshots tienen la forma normalizada", () => {
    const values: (string | undefined)[] = [
      SERIES_BO3.scheduledAt,
      SERIES_NO_TEAMS.scheduledAt,
      SYNTHETIC_TOURNAMENT.beginAt,
      SYNTHETIC_TOURNAMENT.endAt,
      SNAPSHOT_FULL_SCOREBOARD.acquiredAt,
      POLL_BEFORE_DISAPPEARANCE.acquiredAt,
      POLL_AFTER_DISAPPEARANCE.acquiredAt,
      VANISHED_GAME_AVAILABILITY.lastObservedAt,
      ...POLL_BEFORE_DISAPPEARANCE.games.map((game) => game.acquiredAt),
      ...POLL_AFTER_DISAPPEARANCE.games.map((game) => game.acquiredAt),
    ];
    for (const value of values) {
      expect(value).toBeDefined();
      expect(NORMALIZED.test(value ?? "")).toBe(true);
    }
  });
});
