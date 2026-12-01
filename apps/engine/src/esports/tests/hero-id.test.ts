import { describe, expect, test } from "bun:test";
import type { HeroId, PlayerHeroAssignment, PlayerStats, ScoreboardDraft } from "../contracts";
import { AccountId, heroId, steamId } from "../contracts";
import { DRAFT_PARTIAL, SNAPSHOT_FULL_SCOREBOARD, SNAPSHOT_NO_SCOREBOARD, SNAPSHOT_TEN_HEROES_NO_SCOREBOARD } from "../fixtures";
// Garantías de tipos de este archivo (@ts-expect-error): ver TYPE-GUARANTEES.md. `bun test` no las verifica; las
// ejecuta `tsc --noEmit` del motor, y las aserciones de tests/type-guarantees.test.ts las protegen de falsos verdes.
describe("I07 — constructor heroId", () => {
  test("acepta enteros seguros positivos y los devuelve sin transformar", () => {
    expect(heroId(1)).toBe(1 as HeroId);
    expect(heroId(135)).toBe(135 as HeroId);
    expect(typeof heroId(7)).toBe("number");
  });
  test("rechaza 0 (sin héroe seleccionado), sin convertirlo", () => {
    expect(() => heroId(0)).toThrow();
    expect(() => heroId(-0)).toThrow();
  });
  test("rechaza negativos, decimales, NaN, infinitos y enteros no seguros", () => {
    for (const invalid of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1]) {
      expect(() => heroId(invalid)).toThrow();
    }
  });
  test("rechaza valores que no son number, sin coaccionarlos", () => {
    for (const invalid of ["1", null, undefined, true, {}]) {
      expect(() => heroId(invalid as unknown as number)).toThrow();
    }
  });
});
describe("I07 — HeroId nominal (verificado sólo por tsc, no por bun test)", () => {
  test("0 y números planos no son asignables a HeroId", () => {
    // @ts-expect-error el literal 0 no es un HeroId
    const zero: HeroId = 0;
    // @ts-expect-error un number plano no es un HeroId
    const plain: HeroId = 5;
    const widened: number = 5;
    // @ts-expect-error un number no es asignable sin pasar por heroId()
    const fromNumber: HeroId = widened;
    const valid: HeroId = heroId(5); // control positivo
    expect([zero, plain, fromNumber, valid]).toHaveLength(4);
  });
  test("las asignaciones de héroe, picks, bans y estadísticas no aceptan 0 ni numbers planos", () => {
    // @ts-expect-error heroId 0 en una asignación
    const assignment: PlayerHeroAssignment = { side: "radiant", heroId: 0 };
    // @ts-expect-error pick plano en el scoreboard
    const draft: ScoreboardDraft = { picks: { radiant: [1] } };
    // @ts-expect-error ban 0 en el scoreboard
    const bans: ScoreboardDraft = { bans: { dire: [0] } };
    // @ts-expect-error heroId 0 en las estadísticas del jugador
    const stats: PlayerStats = { side: "dire", heroId: 0 };
    // Controles positivos: las mismas formas con un HeroId compilan.
    const okAssignment: PlayerHeroAssignment = { side: "radiant", heroId: heroId(1) };
    const okDraft: ScoreboardDraft = { picks: { radiant: [heroId(1)] } };
    const okBans: ScoreboardDraft = { bans: { dire: [heroId(2)] } };
    const okStats: PlayerStats = { side: "dire", heroId: heroId(3) };
    expect([assignment, draft, bans, stats, okAssignment, okDraft, okBans, okStats]).toHaveLength(8);
  });
  test("un héroe no seleccionado se representa por ausencia explícita", () => {
    const noHero: PlayerStats = { side: "dire", accountId: AccountId.from("1") };
    expect(noHero.heroId).toBeUndefined();
    expect("heroId" in noHero).toBe(false);
  });
  test("HeroId sigue siendo un number en tiempo de ejecución y es utilizable como tal", () => {
    expect(heroId(10) + 1).toBe(11);
  });
});
describe("I07 — fixtures usan HeroId válidos", () => {
  test("picks, bans y asignaciones son enteros positivos", () => {
    const lists: (readonly HeroId[] | undefined)[] = [
      DRAFT_PARTIAL.scoreboard?.picks?.radiant,
      DRAFT_PARTIAL.scoreboard?.bans?.dire,
      SNAPSHOT_FULL_SCOREBOARD.draft?.scoreboard?.picks?.radiant,
      SNAPSHOT_FULL_SCOREBOARD.draft?.scoreboard?.bans?.dire,
    ];
    for (const list of lists) {
      expect(list?.length).toBeGreaterThan(0);
      for (const hero of list ?? []) expect(Number.isSafeInteger(hero) && hero > 0).toBe(true);
    }
    for (const snapshot of [SNAPSHOT_FULL_SCOREBOARD, SNAPSHOT_NO_SCOREBOARD, SNAPSHOT_TEN_HEROES_NO_SCOREBOARD]) {
      for (const assignment of snapshot.draft?.playerHeroes ?? []) expect(Number.isSafeInteger(assignment.heroId) && assignment.heroId > 0).toBe(true);
    }
  });
});
