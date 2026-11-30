import { describe, expect, test } from "bun:test";
import type { DataAvailability } from "../contracts";
import { utcTimestamp } from "../contracts";
import { POLL_AFTER_DISAPPEARANCE, POLL_BEFORE_DISAPPEARANCE, SNAPSHOT_FULL_SCOREBOARD, SNAPSHOT_NO_SCOREBOARD, VANISHED_GAME_AVAILABILITY } from "../fixtures";
// Garantías de tipos de este archivo (@ts-expect-error): ver TYPE-GUARANTEES.md. `bun test` no las verifica; las
// ejecuta `tsc --noEmit` del motor, y las aserciones de tests/type-guarantees.test.ts las protegen de falsos verdes.
const SEEN = utcTimestamp("2030-01-02T20:00:00Z");
describe("DataAvailability — stale exige lastObservedAt (verificado sólo por tsc, no por bun test)", () => {
  test("stale sin lastObservedAt no compila", () => {
    // @ts-expect-error stale exige lastObservedAt
    const bare: DataAvailability = { status: "stale" };
    // @ts-expect-error stale con reason pero sin lastObservedAt
    const withReason: DataAvailability = { status: "stale", reason: "absent_from_latest_response" };
    const ok: DataAvailability = { status: "stale", reason: "absent_from_latest_response", lastObservedAt: SEEN }; // control
    expect([bare, withReason, ok]).toHaveLength(3);
  });
  test("lastObservedAt no admite un string plano ni un valor sin normalizar", () => {
    // @ts-expect-error string plano
    const plain: DataAvailability = { status: "stale", lastObservedAt: "2030-01-02T20:00:00Z" };
    expect(plain).toBeDefined();
  });
  test("los demás estados siguen compilando con y sin lastObservedAt", () => {
    const states: DataAvailability[] = [
      { status: "available" },
      { status: "partial", reason: "draft_in_progress" },
      { status: "absent" },
      { status: "unknown" },
      { status: "partial", lastObservedAt: SEEN },
      { status: "stale", lastObservedAt: SEEN },
    ];
    expect(states.map((state) => state.status)).toEqual(["available", "partial", "absent", "unknown", "partial", "stale"]);
  });
});
describe("DataAvailability — fixtures", () => {
  test("los estados distintos de stale no inventan lastObservedAt", () => {
    expect("lastObservedAt" in SNAPSHOT_FULL_SCOREBOARD.availability).toBe(false);
    expect("lastObservedAt" in SNAPSHOT_NO_SCOREBOARD.availability).toBe(false);
  });
  test("F12: la partida desaparecida es stale con la última observación real", () => {
    expect(VANISHED_GAME_AVAILABILITY.status).toBe("stale");
    expect(VANISHED_GAME_AVAILABILITY.lastObservedAt).toBe(POLL_BEFORE_DISAPPEARANCE.acquiredAt);
    const lastObservedAt = VANISHED_GAME_AVAILABILITY.lastObservedAt;
    if (lastObservedAt === undefined) throw new Error("stale exige lastObservedAt");
    expect(lastObservedAt < POLL_AFTER_DISAPPEARANCE.acquiredAt).toBe(true);
  });
  test("stale se distingue de finalización: el estado no declara que la partida terminó", () => {
    expect(JSON.stringify(VANISHED_GAME_AVAILABILITY)).not.toContain("finished");
    expect("finished" in VANISHED_GAME_AVAILABILITY).toBe(false);
  });
  test("los cinco estados siguen siendo distinguibles", () => {
    const statuses: DataAvailability["status"][] = ["available", "partial", "absent", "stale", "unknown"];
    expect(new Set(statuses).size).toBe(5);
  });
});
