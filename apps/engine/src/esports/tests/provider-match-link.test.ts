import { describe, expect, test } from "bun:test";
import type { AmbiguousLink, MatchedLink, ProviderMatchLink, UnmatchedLink } from "../contracts";
import { pandaScoreId, steamId, utcTimestamp } from "../contracts";
import {
  LINK_AMBIGUOUS_STRUCTURAL,
  LINK_AMBIGUOUS_TWO_CANDIDATES,
  LINK_MATCHED_CROSS_REFERENCE,
  LINK_MATCHED_INFERRED,
  LINK_MATCHED_MANUAL,
  LINK_UNMATCHED,
  LINK_UNMATCHED_WEAK_EVIDENCE,
  LINK_VARIANTS,
  SERIES_BO3,
} from "../fixtures";
// Garantías de tipos de este archivo (@ts-expect-error): ver TYPE-GUARANTEES.md. `bun test` no las verifica; las
// ejecuta `tsc --noEmit` del motor, y las aserciones de tests/type-guarantees.test.ts las protegen de falsos verdes.
const SERIES = pandaScoreId("930001");
const STEAM = steamId("7770000001");
const WEAK = { kind: "team_name", detail: "synthetic" } as const;
const STRUCTURAL = { kind: "roster_account_overlap", detail: "synthetic" } as const;
const MANUAL = { kind: "manual_review", detail: "synthetic", reviewedAt: utcTimestamp("2030-01-02T12:30:00Z") } as const;
const CROSS = { kind: "provider_cross_reference", declaredBy: "pandascore", detail: "synthetic" } as const;
describe("I08 — variantes válidas del vínculo (fixtures F14)", () => {
  test("el catálogo de variantes cubre confirmada, inferida, ambigua y no encontrada", () => {
    expect(LINK_VARIANTS).toHaveLength(7);
    const methods = LINK_VARIANTS.flatMap((link) => (link.status === "matched" ? [link.association.method] : []));
    expect(methods).toEqual(["manual_review", "provider_cross_reference", "inferred"]);
    const statuses = new Set(LINK_VARIANTS.map((link) => link.status));
    expect([...statuses].sort()).toEqual(["ambiguous", "matched", "unmatched"]);
  });
  test("la confirmación manual trae evidencia de revisión humana", () => {
    expect(LINK_MATCHED_MANUAL.association.method).toBe("manual_review");
    expect(LINK_MATCHED_MANUAL.association.method === "manual_review" && LINK_MATCHED_MANUAL.association.evidence.kind).toBe("manual_review");
  });
  test("la referencia cruzada trae evidencia de proveedor congruente con la partida vinculada", () => {
    const association = LINK_MATCHED_CROSS_REFERENCE.association;
    expect(association.method).toBe("provider_cross_reference");
    if (association.method === "provider_cross_reference") {
      expect(association.evidence.kind).toBe("provider_cross_reference");
      expect(association.evidence.declaredBy).toBe("pandascore");
      // Unica fuente de verdad: la evidencia no duplica el ID Steam, que vive en `steamMatchId`.
      expect("referencedSteamMatchId" in association.evidence).toBe(false);
      expect(LINK_MATCHED_CROSS_REFERENCE.steamMatchId).toBe(steamId("7770000301"));
    }
  });
  test("la inferencia se distingue de toda confirmación y se apoya en evidencia estructural", () => {
    const association = LINK_MATCHED_INFERRED.association;
    expect(association.method).toBe("inferred");
    expect(association.method).not.toBe("manual_review");
    expect(association.method).not.toBe("provider_cross_reference");
    if (association.method === "inferred") {
      expect(association.basis.length).toBeGreaterThan(0);
      for (const item of association.basis) expect(["roster_account_overlap", "series_game_correspondence"]).toContain(item.kind);
      // Ningún dato de revisión humana ni de proveedor se cuela en una inferencia.
      expect("evidence" in association).toBe(false);
      expect(JSON.stringify(association)).not.toContain("reviewedAt");
      expect(JSON.stringify(association)).not.toContain("declaredBy");
    }
  });
  test("los vínculos ambiguos tienen al menos dos candidatos y ninguno seleccionado", () => {
    for (const link of [LINK_AMBIGUOUS_TWO_CANDIDATES, LINK_AMBIGUOUS_STRUCTURAL]) {
      expect(link.status).toBe("ambiguous");
      expect(link.candidates.length).toBeGreaterThanOrEqual(2);
      expect("steamMatchId" in link).toBe(false);
      expect("association" in link).toBe(false);
    }
  });
  test("los candidatos ambiguos no traen evidencia de confirmación", () => {
    for (const link of [LINK_AMBIGUOUS_TWO_CANDIDATES, LINK_AMBIGUOUS_STRUCTURAL]) {
      for (const candidate of link.candidates) {
        expect(candidate.evidence.some((item) => item.kind === ("manual_review" as string))).toBe(false);
        expect(candidate.evidence.some((item) => item.kind === ("provider_cross_reference" as string))).toBe(false);
      }
    }
  });
  test("los vínculos no encontrados no seleccionan ninguna partida y no confirman con evidencia débil", () => {
    for (const link of [LINK_UNMATCHED, LINK_UNMATCHED_WEAK_EVIDENCE]) {
      expect(link.status).toBe("unmatched");
      expect("steamMatchId" in link).toBe(false);
    }
    expect(LINK_UNMATCHED.evidence).toHaveLength(0);
    expect(LINK_UNMATCHED_WEAK_EVIDENCE.evidence.every((item) => item.kind === "league_name")).toBe(true);
  });
  test("ningún vínculo matched se sustenta sólo en nombre, hora o liga", () => {
    const weakKinds = ["team_name", "scheduled_time", "league_name"];
    for (const link of LINK_VARIANTS) {
      if (link.status !== "matched") continue;
      const association = link.association;
      const primary = association.method === "inferred" ? association.basis : [association.evidence];
      for (const item of primary) expect(weakKinds).not.toContain(item.kind);
    }
  });
});
// Valores que aparecen más de una vez, sin repetirse en el resultado.
function duplicates(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) repeated.add(value);
    seen.add(value);
  }
  return [...repeated];
}
function steamIdsOf(link: ProviderMatchLink): string[] {
  if (link.status === "matched") return [link.steamMatchId];
  if (link.status === "ambiguous") return link.candidates.map((candidate) => candidate.steamMatchId);
  return [];
}
describe("F14 — coherencia cruzada del catálogo de vínculos", () => {
  test("el detector de repetidos funciona (control)", () => {
    expect(duplicates(["a", "b", "a", "a"])).toEqual(["a"]);
    expect(duplicates(["a", "b"])).toEqual([]);
  });
  test("cada par (serie, mapa) aparece en un solo vínculo, incluidos los vínculos sin mapa", () => {
    const keys = LINK_VARIANTS.map((link) => `${link.pandaScoreSeriesId}|${link.pandaScoreGameId ?? "(sin mapa)"}`);
    expect(duplicates(keys)).toEqual([]);
  });
  test("un mapa pertenece a una sola serie y, si es de SERIES_BO3, esa serie es SERIES_BO3", () => {
    const seriesByGame = new Map<string, string>();
    for (const link of LINK_VARIANTS) {
      const gameId = link.pandaScoreGameId;
      if (gameId === undefined) continue;
      const known = seriesByGame.get(gameId);
      if (known !== undefined) expect(known).toBe(link.pandaScoreSeriesId);
      seriesByGame.set(gameId, link.pandaScoreSeriesId);
      if ((SERIES_BO3.gameIds ?? []).includes(gameId)) expect(link.pandaScoreSeriesId).toBe(SERIES_BO3.id);
    }
  });
  test("un steamMatchId no aparece en dos vínculos ni como vinculado y candidato a la vez", () => {
    const all = LINK_VARIANTS.flatMap(steamIdsOf);
    expect(all.length).toBeGreaterThan(0);
    expect(duplicates(all)).toEqual([]);
  });
});
describe("I08 — combinaciones incoherentes no compilan (verificado sólo por tsc, no por bun test)", () => {
  test("controles positivos: las formas correctas equivalentes compilan", () => {
    const base = { status: "matched", pandaScoreSeriesId: SERIES, steamMatchId: STEAM } as const;
    const manual: MatchedLink = { ...base, association: { method: "manual_review", evidence: MANUAL } };
    const cross: MatchedLink = { ...base, association: { method: "provider_cross_reference", evidence: CROSS } };
    const inferred: MatchedLink = { ...base, association: { method: "inferred", basis: [STRUCTURAL], supporting: [WEAK] } };
    const candidate = { steamMatchId: STEAM, evidence: [WEAK] };
    const ambiguous: AmbiguousLink = { status: "ambiguous", pandaScoreSeriesId: SERIES, candidates: [candidate, candidate] };
    const unmatched: UnmatchedLink = { status: "unmatched", pandaScoreSeriesId: SERIES, evidence: [WEAK] };
    expect([manual, cross, inferred, ambiguous, unmatched]).toHaveLength(5);
  });
  test("matched exige association y un método de confirmación o inferencia válido", () => {
    // @ts-expect-error falta association
    const noAssociation: MatchedLink = { status: "matched", pandaScoreSeriesId: SERIES, steamMatchId: STEAM };
    // @ts-expect-error team_name no es un método de asociación
    const byName: MatchedLink = { status: "matched", pandaScoreSeriesId: SERIES, steamMatchId: STEAM, association: { method: "team_name", evidence: WEAK } };
    expect([noAssociation, byName]).toHaveLength(2);
  });
  test("manual_review exige evidencia de revisión humana", () => {
    // @ts-expect-error evidencia de referencia cruzada bajo método manual_review
    const wrongEvidence: MatchedLink = { status: "matched", pandaScoreSeriesId: SERIES, steamMatchId: STEAM, association: { method: "manual_review", evidence: CROSS } };
    // @ts-expect-error evidencia por nombre bajo método manual_review
    const weakEvidence: MatchedLink = { status: "matched", pandaScoreSeriesId: SERIES, steamMatchId: STEAM, association: { method: "manual_review", evidence: WEAK } };
    // @ts-expect-error la revisión manual exige reviewedAt
    const noReviewDate: MatchedLink = { status: "matched", pandaScoreSeriesId: SERIES, steamMatchId: STEAM, association: { method: "manual_review", evidence: { kind: "manual_review", detail: "x" } } };
    // @ts-expect-error falta la evidencia
    const noEvidence: MatchedLink = { status: "matched", pandaScoreSeriesId: SERIES, steamMatchId: STEAM, association: { method: "manual_review" } };
    expect([wrongEvidence, weakEvidence, noReviewDate, noEvidence]).toHaveLength(4);
  });
  test("provider_cross_reference exige evidencia de referencia cruzada", () => {
    // @ts-expect-error evidencia de revisión manual bajo método provider_cross_reference
    const wrongEvidence: MatchedLink = { status: "matched", pandaScoreSeriesId: SERIES, steamMatchId: STEAM, association: { method: "provider_cross_reference", evidence: MANUAL } };
    // @ts-expect-error evidencia por nombre bajo método provider_cross_reference
    const weakEvidence: MatchedLink = { status: "matched", pandaScoreSeriesId: SERIES, steamMatchId: STEAM, association: { method: "provider_cross_reference", evidence: WEAK } };
    // @ts-expect-error la referencia cruzada exige declaredBy
    const noDeclarant: MatchedLink = { status: "matched", pandaScoreSeriesId: SERIES, steamMatchId: STEAM, association: { method: "provider_cross_reference", evidence: { kind: "provider_cross_reference", detail: "x" } } };
    expect([wrongEvidence, weakEvidence, noDeclarant]).toHaveLength(3);
  });
  test("una referencia cruzada con un segundo ID Steam no puede construirse (sin duplicidad de identificadores)", () => {
    const divergent: MatchedLink = {
      status: "matched",
      pandaScoreSeriesId: SERIES,
      steamMatchId: STEAM,
      association: {
        method: "provider_cross_reference",
        // @ts-expect-error la evidencia no admite un ID Steam propio que pueda diferir de steamMatchId
        evidence: { kind: "provider_cross_reference", declaredBy: "pandascore", referencedSteamMatchId: steamId("7770000999"), detail: "x" },
      },
    };
    expect(divergent.steamMatchId).toBe(STEAM);
  });
  test("inferred exige evidencia estructural y no puede disfrazarse de confirmación", () => {
    // @ts-expect-error basis vacío
    const emptyBasis: MatchedLink = { status: "matched", pandaScoreSeriesId: SERIES, steamMatchId: STEAM, association: { method: "inferred", basis: [] } };
    // @ts-expect-error basis sólo con evidencia débil (nombre)
    const weakBasis: MatchedLink = { status: "matched", pandaScoreSeriesId: SERIES, steamMatchId: STEAM, association: { method: "inferred", basis: [WEAK] } };
    // @ts-expect-error inferred no lleva evidencia de revisión humana en lugar de basis
    const manualAsInferred: MatchedLink = { status: "matched", pandaScoreSeriesId: SERIES, steamMatchId: STEAM, association: { method: "inferred", evidence: MANUAL } };
    // @ts-expect-error basis no admite evidencia de referencia cruzada
    const crossAsBasis: MatchedLink = { status: "matched", pandaScoreSeriesId: SERIES, steamMatchId: STEAM, association: { method: "inferred", basis: [CROSS] } };
    expect([emptyBasis, weakBasis, manualAsInferred, crossAsBasis]).toHaveLength(4);
  });
  test("una confirmación no puede llevar basis de inferencia", () => {
    // @ts-expect-error manual_review con basis en vez de evidence
    const manualWithBasis: MatchedLink = { status: "matched", pandaScoreSeriesId: SERIES, steamMatchId: STEAM, association: { method: "manual_review", basis: [STRUCTURAL] } };
    expect(manualWithBasis).toBeDefined();
  });
  test("ambiguous exige dos o más candidatos y no selecciona ninguno", () => {
    const candidate = { steamMatchId: STEAM, evidence: [WEAK] };
    // @ts-expect-error un solo candidato no es ambigüedad
    const single: AmbiguousLink = { status: "ambiguous", pandaScoreSeriesId: SERIES, candidates: [candidate] };
    // @ts-expect-error sin candidatos
    const none: AmbiguousLink = { status: "ambiguous", pandaScoreSeriesId: SERIES, candidates: [] };
    const selected: AmbiguousLink = {
      status: "ambiguous",
      pandaScoreSeriesId: SERIES,
      // @ts-expect-error un vínculo ambiguo no tiene steamMatchId seleccionado
      steamMatchId: STEAM,
      candidates: [candidate, candidate],
    };
    // @ts-expect-error un candidato no puede traer evidencia de confirmación
    const confirmedCandidate: AmbiguousLink = { status: "ambiguous", pandaScoreSeriesId: SERIES, candidates: [{ steamMatchId: STEAM, evidence: [MANUAL] }, candidate] };
    expect([single, none, selected, confirmedCandidate]).toHaveLength(4);
  });
  test("unmatched no selecciona partida ni admite evidencia de confirmación", () => {
    const withSteam: UnmatchedLink = {
      status: "unmatched",
      pandaScoreSeriesId: SERIES,
      // @ts-expect-error un vínculo no encontrado no tiene steamMatchId
      steamMatchId: STEAM,
      evidence: [],
    };
    // @ts-expect-error evidencia de revisión manual en un vínculo no encontrado
    const withManual: UnmatchedLink = { status: "unmatched", pandaScoreSeriesId: SERIES, evidence: [MANUAL] };
    expect([withSteam, withManual]).toHaveLength(2);
  });
  test("los estados siguen siendo una unión discriminada exhaustiva", () => {
    function describeLink(link: ProviderMatchLink): string {
      switch (link.status) {
        case "matched":
          return link.association.method;
        case "ambiguous":
          return `candidates:${link.candidates.length}`;
        case "unmatched":
          return "none";
      }
    }
    expect(LINK_VARIANTS.map(describeLink)).toEqual([
      "manual_review",
      "provider_cross_reference",
      "inferred",
      "candidates:2",
      "candidates:2",
      "none",
      "none",
    ]);
  });
});
