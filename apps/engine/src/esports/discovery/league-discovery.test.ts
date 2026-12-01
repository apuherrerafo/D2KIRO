import { describe, expect, test } from "bun:test";
import { adaptOpenDotaLeagues, adaptValveLeagueInfoList } from "../adapters";
import { leagueId, utcTimestamp } from "../contracts";
import type { OpenDotaLeague, ValveLeague } from "../contracts";
import { classifyLeague } from "./classify";
import type { LeagueSources } from "./classify";
import { createFetchText } from "./fetch";
import type { FetchOutcome } from "./fetch";
import { createLeagueDiscovery, MIN_VALVE_INTERVAL_MS, OPENDOTA_LEAGUES_URL, VALVE_LEAGUES_URL } from "./league-discovery";
import type { DiscoveryOptions } from "./league-discovery";

const AT = utcTimestamp("2030-01-02T12:00:00Z");
const MIN = 60_000;
const HOUR = 60 * MIN;

type ValveRow = { id: number; tier: number; name?: string; activity?: number };
function valveText(rows: readonly ValveRow[]): string {
  return JSON.stringify({
    infos: rows.map((row) => ({
      league_id: row.id,
      name: row.name ?? `Synthetic League ${row.id}`,
      tier: row.tier,
      region: 0,
      most_recent_activity: row.activity ?? 1_900_000_000,
      total_prize_pool: 0,
      start_timestamp: 0,
      end_timestamp: 0,
      status: 5,
    })),
  });
}
type OdRow = { id: number; tier: string | null };
function odText(rows: readonly OdRow[]): string {
  return JSON.stringify(rows.map((row) => ({ leagueid: row.id, ticket: null, banner: null, tier: row.tier, name: `Synthetic League ${row.id}` })));
}

// Catálogos sintéticos pequeños: 3 ligas conocidas (amateur, profesional, premium).
const VALVE_BASE: ValveRow[] = [{ id: 101, tier: 1 }, { id: 102, tier: 2 }, { id: 103, tier: 5 }];
const OD_BASE: OdRow[] = [{ id: 101, tier: "excluded" }, { id: 102, tier: "professional" }, { id: 103, tier: "premium" }];
const L = leagueId;

class Harness {
  nowMs = Date.UTC(2030, 0, 2, 12, 0, 0);
  calls: string[] = [];
  responses = new Map<string, FetchOutcome>();
  constructor(valve: FetchOutcome | string, openDota: FetchOutcome | string) {
    this.set(VALVE_LEAGUES_URL, valve);
    this.set(OPENDOTA_LEAGUES_URL, openDota);
  }
  set(url: string, outcome: FetchOutcome | string) {
    this.responses.set(url, typeof outcome === "string" ? { ok: true, text: outcome } : outcome);
  }
  discovery(extra: Partial<DiscoveryOptions> = {}) {
    return createLeagueDiscovery({
      nowMs: () => this.nowMs,
      minEntries: 3,
      fetchText: async (url) => {
        this.calls.push(url);
        return this.responses.get(url) ?? { ok: false, code: "network" };
      },
      ...extra,
    });
  }
  count(url: string) {
    return this.calls.filter((call) => call === url).length;
  }
}
const DOWN: FetchOutcome = { ok: false, code: "http_status" };

describe("adaptador de Valve", () => {
  test("conserva league_id y tier; omite fechas en 0 y campos ausentes", () => {
    const text = JSON.stringify({ infos: [{ league_id: 7, name: "Synthetic", tier: 2, most_recent_activity: 0, start_timestamp: 1_363_651_200, status: 5 }] });
    expect(adaptValveLeagueInfoList(text, AT).leagues).toEqual([
      { leagueId: 7, name: "Synthetic", tier: 2, status: 5, startAt: "2013-03-19T00:00:00Z" },
    ] as never);
  });
  test("una entrada sin tier legible se rechaza: nunca se asume amateur", () => {
    const text = JSON.stringify({ infos: [{ league_id: 1 }, { league_id: 2, tier: "x" }, { league_id: 3, tier: 1 }] });
    const result = adaptValveLeagueInfoList(text, AT);
    expect(result.leagues.map((league) => league.leagueId)).toEqual([3] as never);
    expect(result.rejections.map((entry) => entry.code)).toEqual(["invalid_tier", "invalid_number"]);
    expect(result.received).toBe(3);
  });
  test.each([
    ["", "invalid_json", "$"],
    ["<html>", "invalid_json", "$"],
    [`{"infos":{}}`, "invalid_shape", "$.infos"],
    [`{"result":[]}`, "invalid_shape", "$.infos"],
  ] as const)("respuesta inservible %p", (text, code, path) => {
    expect(adaptValveLeagueInfoList(text, AT)).toEqual({ acquiredAt: AT, leagues: [], received: 0, rejections: [{ code, path }] });
  });
  test("ids inválidos se rechazan; un id repetido se descarta entero (no gana el primero) y el resto se conserva", () => {
    const text = JSON.stringify({ infos: [{ league_id: 0, tier: 1 }, { league_id: 5, tier: 2 }, { league_id: 5, tier: 1 }, { league_id: 9, tier: 2 }, 7] });
    const result = adaptValveLeagueInfoList(text, AT);
    expect(result.leagues.map((league) => league.leagueId)).toEqual([9] as never);
    expect(result.rejections.map((entry) => entry.code)).toEqual(["invalid_record", "invalid_id", "duplicate_id", "duplicate_id"]);
  });
});

describe("adaptador de OpenDota", () => {
  test("conserva el tier, omite el nulo y rechaza un tier desconocido", () => {
    const result = adaptOpenDotaLeagues(odText([{ id: 1, tier: "premium" }, { id: 2, tier: null }, { id: 3, tier: "weird" }]), AT);
    expect(result.leagues.map((league) => league.tier)).toEqual(["premium", undefined, undefined]);
    expect(result.leagues.map((league) => "tier" in league)).toEqual([true, false, false]);
    expect(result.rejections.map((entry) => entry.code)).toEqual(["invalid_tier"]);
  });
  test("un leagueid repetido se descarta entero", () => {
    const result = adaptOpenDotaLeagues(odText([{ id: 3, tier: "professional" }, { id: 3, tier: "excluded" }, { id: 4, tier: "premium" }]), AT);
    expect(result.leagues.map((league) => league.leagueId)).toEqual([4] as never);
    expect(result.rejections.map((entry) => entry.code)).toEqual(["duplicate_id", "duplicate_id"]);
  });

  test("forma inesperada", () => {
    expect(adaptOpenDotaLeagues(`{"a":1}`, AT).rejections).toEqual([{ code: "invalid_shape", path: "$" }]);
  });
});

describe("clasificación", () => {
  const valve = (rows: readonly ValveLeague[]) => new Map(rows.map((row) => [row.leagueId, row]));
  const od = (rows: readonly OpenDotaLeague[]) => new Map(rows.map((row) => [row.leagueId, row]));
  const V = (id: number, tier: number): ValveLeague => ({ leagueId: L(id), tier });
  const O = (id: number, tier: OpenDotaLeague["tier"]): OpenDotaLeague => ({ leagueId: L(id), ...(tier === undefined ? {} : { tier }) });

  test.each([
    ["Valve tier 2 sin OpenDota", { valve: valve([V(1, 2)]), openDota: null }, "professional", "valve_tier"],
    ["Valve tier 5 (premium)", { valve: valve([V(1, 5)]), openDota: od([O(1, "premium")]) }, "professional", "valve_tier"],
    ["Valve tier 1", { valve: valve([V(1, 1)]), openDota: od([O(1, "excluded")]) }, "amateur", "valve_tier"],
    ["Valve tier 1 y OpenDota no la conoce", { valve: valve([V(1, 1)]), openDota: od([]) }, "amateur", "valve_tier"],
    ["Valve profesional, OpenDota excluded", { valve: valve([V(1, 2)]), openDota: od([O(1, "excluded")]) }, "pending", "discrepancy"],
    ["Valve amateur, OpenDota professional", { valve: valve([V(1, 1)]), openDota: od([O(1, "professional")]) }, "pending", "discrepancy"],
    ["Valve tier 0", { valve: valve([V(1, 0)]), openDota: null }, "pending", "unclassified_tier"],
    ["liga desconocida para Valve", { valve: valve([V(2, 2)]), openDota: od([O(1, "professional")]) }, "pending", "unknown_league"],
    ["sin Valve, OpenDota professional", { valve: null, openDota: od([O(1, "professional")]) }, "professional", "opendota_fallback"],
    ["sin Valve, OpenDota premium", { valve: null, openDota: od([O(1, "premium")]) }, "professional", "opendota_fallback"],
    ["sin Valve, OpenDota excluded", { valve: null, openDota: od([O(1, "excluded")]) }, "amateur", "opendota_fallback"],
    ["sin Valve, OpenDota amateur", { valve: null, openDota: od([O(1, "amateur")]) }, "amateur", "opendota_fallback"],
    ["sin Valve, OpenDota tier nulo", { valve: null, openDota: od([O(1, undefined)]) }, "pending", "unknown_league"],
    ["sin Valve, OpenDota no la conoce", { valve: null, openDota: od([]) }, "pending", "unknown_league"],
    ["sin ningún catálogo", { valve: null, openDota: null }, "pending", "no_catalog"],
  ] as readonly [string, LeagueSources, string, string][])("%s → %s", (_, sources, classification, basis) => {
    expect(classifyLeague(L(1), sources)).toEqual({ leagueId: 1, classification, basis } as never);
  });
});

describe("descubrimiento automático", () => {
  test("una liga profesional nueva se descubre sola en el siguiente refresco, sin lista manual", async () => {
    const h = new Harness(valveText(VALVE_BASE), odText(OD_BASE));
    const discovery = h.discovery();
    const first = await discovery.refreshIfDue();
    expect(first).toEqual({ valve: "updated", openDota: "updated", newProfessional: [], discrepancies: 0 });
    expect(discovery.classify(L(999)).classification).toBe("pending");
    h.nowMs += 16 * MIN;
    h.set(VALVE_LEAGUES_URL, valveText([...VALVE_BASE, { id: 999, tier: 2 }, { id: 998, tier: 1 }]));
    const second = await discovery.refreshIfDue();
    expect(second.newProfessional).toEqual([999] as never);
    expect(discovery.classify(L(999))).toEqual({ leagueId: 999, classification: "professional", basis: "valve_tier" } as never);
    expect(discovery.classify(L(998)).classification).toBe("amateur");
  });

  test("una liga nueva en discrepancia con OpenDota no se anuncia como profesional: queda pendiente", async () => {
    const h = new Harness(valveText(VALVE_BASE), odText([...OD_BASE, { id: 999, tier: "excluded" }]));
    const discovery = h.discovery();
    await discovery.refreshIfDue();
    h.nowMs += 16 * MIN;
    h.set(VALVE_LEAGUES_URL, valveText([...VALVE_BASE, { id: 999, tier: 2 }]));
    const report = await discovery.refreshIfDue();
    expect(report.newProfessional).toEqual([]);
    expect(discovery.classify(L(999))).toMatchObject({ classification: "pending", basis: "discrepancy" });
  });

  test("si OpenDota la clasifica en contra en la MISMA corrida, tampoco se anuncia", async () => {
    const h = new Harness(valveText(VALVE_BASE), odText(OD_BASE));
    const discovery = h.discovery();
    await discovery.refreshIfDue();
    h.nowMs += 7 * HOUR;
    h.set(VALVE_LEAGUES_URL, valveText([...VALVE_BASE, { id: 999, tier: 2 }]));
    h.set(OPENDOTA_LEAGUES_URL, odText([...OD_BASE, { id: 999, tier: "excluded" }]));
    const report = await discovery.refreshIfDue();
    expect(report).toMatchObject({ valve: "updated", openDota: "updated", newProfessional: [], discrepancies: 1 });
    expect(discovery.classify(L(999)).classification).toBe("pending");
  });

  test("una liga en discrepancia que se resuelve después, sin cambiar de tier, se descubre entonces", async () => {
    const h = new Harness(valveText([...VALVE_BASE, { id: 999, tier: 2 }]), odText([...OD_BASE, { id: 999, tier: "excluded" }]));
    const discovery = h.discovery();
    expect(await discovery.refreshIfDue()).toMatchObject({ newProfessional: [], discrepancies: 1 });
    h.nowMs += 7 * HOUR;
    h.set(VALVE_LEAGUES_URL, valveText([...VALVE_BASE, { id: 999, tier: 2 }]));
    h.set(OPENDOTA_LEAGUES_URL, odText([...OD_BASE, { id: 999, tier: "professional" }]));
    expect(await discovery.refreshIfDue()).toMatchObject({ newProfessional: [999], discrepancies: 0 });
    h.nowMs += 16 * MIN;
    expect((await discovery.refreshIfDue()).newProfessional).toEqual([]);
  });

  test("con Valve caído no se anuncia nada y al volver la línea base no se inunda de avisos", async () => {
    const h = new Harness(DOWN, odText(OD_BASE));
    const discovery = h.discovery();
    expect((await discovery.refreshIfDue()).newProfessional).toEqual([]);
    h.nowMs += 16 * MIN;
    h.set(VALVE_LEAGUES_URL, valveText(VALVE_BASE));
    expect((await discovery.refreshIfDue()).newProfessional).toEqual([]);
  });

  test("una liga que sube de tier también se descubre", async () => {
    // OpenDota todavía no clasifica la liga 101 (tier nulo): no hay desacuerdo, sólo retraso.
    const h = new Harness(valveText(VALVE_BASE), odText([{ id: 101, tier: null }, { id: 102, tier: "professional" }, { id: 103, tier: "premium" }]));
    const discovery = h.discovery();
    await discovery.refreshIfDue();
    h.nowMs += 16 * MIN;
    h.set(VALVE_LEAGUES_URL, valveText([{ id: 101, tier: 2 }, { id: 102, tier: 2 }, { id: 103, tier: 5 }]));
    expect((await discovery.refreshIfDue()).newProfessional).toEqual([101] as never);
  });

  test("no consulta antes de que venza el intervalo y el piso de Valve son 5 minutos", async () => {
    const h = new Harness(valveText(VALVE_BASE), odText(OD_BASE));
    const discovery = h.discovery({ valveIntervalMs: 1_000, openDotaIntervalMs: 1_000 });
    await discovery.refreshIfDue();
    h.nowMs += MIN_VALVE_INTERVAL_MS - 1;
    expect(await discovery.refreshIfDue()).toMatchObject({ valve: "not_due", openDota: "not_due" });
    h.nowMs += 1;
    expect((await discovery.refreshIfDue()).valve).toBe("updated");
    expect(h.count(VALVE_LEAGUES_URL)).toBe(2);
    expect(h.count(OPENDOTA_LEAGUES_URL)).toBe(1);
  });

  test("OpenDota se consulta con su propia cadencia, más lenta", async () => {
    const h = new Harness(valveText(VALVE_BASE), odText(OD_BASE));
    const discovery = h.discovery();
    await discovery.refreshIfDue();
    for (let step = 0; step < 4; step += 1) {
      h.nowMs += 16 * MIN;
      await discovery.refreshIfDue();
    }
    expect(h.count(VALVE_LEAGUES_URL)).toBe(5);
    expect(h.count(OPENDOTA_LEAGUES_URL)).toBe(1);
  });

  test("clasificar no genera tráfico: se puede pedir por partida o por usuario", async () => {
    const h = new Harness(valveText(VALVE_BASE), odText(OD_BASE));
    const discovery = h.discovery();
    await discovery.refreshIfDue();
    const before = h.calls.length;
    for (let index = 0; index < 1_000; index += 1) discovery.classify(L(100 + (index % 5)));
    expect(h.calls.length).toBe(before);
  });

  test("una corrida a la vez: llamadas simultáneas comparten la misma petición", async () => {
    const h = new Harness(valveText(VALVE_BASE), odText(OD_BASE));
    const discovery = h.discovery();
    const [a, b] = await Promise.all([discovery.refreshIfDue(), discovery.refreshIfDue()]);
    expect(a).toBe(b);
    expect(h.count(VALVE_LEAGUES_URL)).toBe(1);
  });

  test("las discrepancias entre Valve y OpenDota se cuentan y quedan pendientes", async () => {
    const h = new Harness(valveText(VALVE_BASE), odText([{ id: 101, tier: "professional" }, { id: 102, tier: "excluded" }, { id: 103, tier: "premium" }]));
    const discovery = h.discovery();
    expect((await discovery.refreshIfDue()).discrepancies).toBe(2);
    expect(discovery.classify(L(101))).toMatchObject({ classification: "pending", basis: "discrepancy" });
    expect(discovery.classify(L(102))).toMatchObject({ classification: "pending", basis: "discrepancy" });
    expect(discovery.classify(L(103)).classification).toBe("professional");
  });
});

describe("fuentes que se contradicen", () => {
  test("una liga repetida con tiers distintos en Valve queda pendiente, no profesional ni amateur", async () => {
    // Un par repetido entre muchas ligas sanas (menos del 5 % rechazado) no tumba el catálogo.
    const filler = Array.from({ length: 80 }, (_, index) => ({ id: 500 + index, tier: 1 }));
    const rows = [{ id: 101, tier: 1 }, { id: 102, tier: 2 }, { id: 102, tier: 1 }, { id: 103, tier: 5 }, { id: 104, tier: 1 }, ...filler];
    const discovery = new Harness(valveText(rows), odText([...OD_BASE, { id: 104, tier: "excluded" }])).discovery();
    await discovery.refreshIfDue();
    expect(discovery.classify(L(102))).toMatchObject({ classification: "pending", basis: "unknown_league" });
    expect(discovery.classify(L(103)).classification).toBe("professional");
  });
});

describe("caídas de proveedores", () => {
  test("Valve caído desde el inicio: se clasifica con OpenDota como respaldo", async () => {
    const h = new Harness(DOWN, odText(OD_BASE));
    const discovery = h.discovery();
    expect(await discovery.refreshIfDue()).toMatchObject({ valve: { failed: "http_status" }, openDota: "updated" });
    expect(discovery.classify(L(102))).toMatchObject({ classification: "professional", basis: "opendota_fallback" });
    expect(discovery.classify(L(101))).toMatchObject({ classification: "amateur", basis: "opendota_fallback" });
    expect(discovery.status().valve).toMatchObject({ loaded: false, usable: false, lastFailure: "http_status" });
  });

  test("ambos caídos: todo queda pendiente, nada se inventa", async () => {
    const discovery = new Harness(DOWN, { ok: false, code: "timeout" }).discovery();
    await discovery.refreshIfDue();
    expect(discovery.classify(L(102))).toMatchObject({ classification: "pending", basis: "no_catalog" });
  });

  test("tras una caída se sigue sirviendo el catálogo anterior y, al vencer, se cae a OpenDota", async () => {
    const h = new Harness(valveText(VALVE_BASE), odText(OD_BASE));
    const discovery = h.discovery({ valveMaxAgeMs: 2 * HOUR });
    await discovery.refreshIfDue();
    h.set(VALVE_LEAGUES_URL, DOWN);
    h.nowMs += HOUR;
    await discovery.refreshIfDue();
    expect(discovery.classify(L(102)).basis).toBe("valve_tier");
    h.nowMs += 90 * MIN;
    expect(discovery.classify(L(102)).basis).toBe("opendota_fallback");
    h.set(VALVE_LEAGUES_URL, valveText(VALVE_BASE));
    h.nowMs += 2 * HOUR;
    await discovery.refreshIfDue();
    expect(discovery.classify(L(102)).basis).toBe("valve_tier");
    expect(discovery.status().valve.consecutiveFailures).toBe(0);
  });

  test("espera creciente tras fallos consecutivos, con tope", async () => {
    const h = new Harness(DOWN, odText(OD_BASE));
    const discovery = h.discovery();
    const attempts: number[] = [];
    for (let minute = 0; minute <= 300; minute += 1) {
      const before = h.count(VALVE_LEAGUES_URL);
      await discovery.refreshIfDue();
      if (h.count(VALVE_LEAGUES_URL) > before) attempts.push(minute);
      h.nowMs += MIN;
    }
    const gaps = attempts.slice(1).map((at, index) => at - attempts[index]!);
    expect(gaps.slice(0, 4)).toEqual([10, 20, 40, 60]);
    expect(Math.max(...gaps)).toBe(60);
  });

  test("OpenDota caído se reintenta cada hora como máximo, no cada 6 h ni cada minuto", async () => {
    const h = new Harness(valveText(VALVE_BASE), DOWN);
    h.set(OPENDOTA_LEAGUES_URL, DOWN);
    h.set(VALVE_LEAGUES_URL, valveText(VALVE_BASE));
    const discovery = h.discovery();
    const attempts: number[] = [];
    for (let minute = 0; minute <= 400; minute += 1) {
      const before = h.count(OPENDOTA_LEAGUES_URL);
      await discovery.refreshIfDue();
      if (h.count(OPENDOTA_LEAGUES_URL) > before) attempts.push(minute);
      h.nowMs += MIN;
    }
    expect(attempts.slice(1).map((at, index) => at - attempts[index]!).every((gap) => gap === 60)).toBe(true);
  });

  test("con Valve vencido las discrepancias no se cuentan: classify ya no las produce", async () => {
    const h = new Harness(valveText(VALVE_BASE), odText([{ id: 101, tier: "professional" }, { id: 102, tier: "excluded" }, { id: 103, tier: "premium" }]));
    const discovery = h.discovery({ valveMaxAgeMs: 2 * HOUR });
    expect((await discovery.refreshIfDue()).discrepancies).toBe(2);
    h.set(VALVE_LEAGUES_URL, DOWN);
    h.nowMs += 7 * HOUR;
    const report = await discovery.refreshIfDue();
    expect(report.openDota).toBe("updated");
    expect(report.discrepancies).toBe(0);
    expect(discovery.classify(L(101)).basis).toBe("opendota_fallback");
  });

  test.each([
    ["HTML en lugar de JSON", "<html>Service unavailable</html>", "invalid_response"],
    ["JSON truncado", valveText(VALVE_BASE).slice(0, 80), "invalid_response"],
    ["catálogo con otra forma", `{"infos":[{"x":1},{"y":2},{"z":3},{"w":4}]}`, "invalid_response"],
    ["catálogo vacío", `{"infos":[]}`, "implausible_catalog"],
  ])("%s no reemplaza al catálogo bueno", async (_, body, failure) => {
    const h = new Harness(valveText(VALVE_BASE), odText(OD_BASE));
    const discovery = h.discovery();
    await discovery.refreshIfDue();
    h.set(VALVE_LEAGUES_URL, body);
    h.nowMs += 16 * MIN;
    expect((await discovery.refreshIfDue()).valve).toEqual({ failed: failure } as never);
    expect(discovery.status().valve).toMatchObject({ loaded: true, leagues: 3 });
    expect(discovery.classify(L(102)).classification).toBe("professional");
  });

  test("un catálogo que encoge a menos de la mitad se descarta", async () => {
    const h = new Harness(valveText([...VALVE_BASE, { id: 104, tier: 2 }, { id: 105, tier: 2 }, { id: 106, tier: 1 }]), odText(OD_BASE));
    const discovery = h.discovery({ minEntries: 2 });
    await discovery.refreshIfDue();
    h.set(VALVE_LEAGUES_URL, valveText([{ id: 101, tier: 1 }, { id: 102, tier: 2 }]));
    h.nowMs += 16 * MIN;
    expect((await discovery.refreshIfDue()).valve).toEqual({ failed: "catalog_shrunk" } as never);
    expect(discovery.status().valve.leagues).toBe(6);
  });

  test("con el umbral real de entradas, un catálogo pequeño es implausible", async () => {
    const discovery = new Harness(valveText(VALVE_BASE), odText(OD_BASE)).discovery({ minEntries: undefined });
    expect((await discovery.refreshIfDue()).valve).toEqual({ failed: "implausible_catalog" } as never);
  });
});

describe("cliente inyectado defectuoso", () => {
  test("un fetchText que lanza cuenta como fallo de red y no rechaza la promesa del refresco", async () => {
    const discovery = createLeagueDiscovery({
      nowMs: () => Date.UTC(2030, 0, 2),
      minEntries: 3,
      fetchText: async () => {
        throw new Error("boom https://secret.invalid/x");
      },
    });
    const report = await discovery.refreshIfDue();
    expect(report).toMatchObject({ valve: { failed: "network" }, openDota: { failed: "network" } });
    expect(JSON.stringify(report)).not.toContain("secret");
    expect(discovery.classify(L(1)).basis).toBe("no_catalog");
  });
});

describe("arranque periódico", () => {
  test("start hace la primera carga, programa el tick y stop lo cancela", async () => {
    const h = new Harness(valveText(VALVE_BASE), odText(OD_BASE));
    let scheduled: { callback: () => void; ms: number } | undefined;
    let cancelled = 0;
    const discovery = h.discovery({
      tickMs: 30_000,
      setTimer: (callback, ms) => {
        scheduled = { callback, ms };
        return () => {
          cancelled += 1;
        };
      },
    });
    expect((await discovery.start()).valve).toBe("updated");
    expect(scheduled?.ms).toBe(30_000);
    await discovery.start();
    h.nowMs += 16 * MIN;
    scheduled?.callback();
    await discovery.refreshIfDue();
    expect(h.count(VALVE_LEAGUES_URL)).toBe(2);
    discovery.stop();
    discovery.stop();
    expect(cancelled).toBe(1);
  });
});

describe("cliente HTTP acotado", () => {
  const fetchOf = (response: () => Response | Promise<Response>): typeof fetch => (async () => response()) as unknown as typeof fetch;
  const limits = { timeoutMs: 1_000, maxBytes: 100 };

  test("200 entrega el texto", async () => {
    expect(await createFetchText(fetchOf(() => new Response("hola")))("https://x.invalid/a", limits)).toEqual({ ok: true, text: "hola" });
  });
  test("estado distinto de 2xx", async () => {
    expect(await createFetchText(fetchOf(() => new Response("no", { status: 503 })))("https://x.invalid/a", limits)).toEqual({ ok: false, code: "http_status" });
  });
  test("excede el tamaño, declarado o real", async () => {
    const big = "x".repeat(500);
    expect(await createFetchText(fetchOf(() => new Response(big, { headers: { "content-length": "500" } })))("https://x.invalid/a", limits)).toEqual({ ok: false, code: "too_large" });
    expect(await createFetchText(fetchOf(() => new Response(big)))("https://x.invalid/a", limits)).toEqual({ ok: false, code: "too_large" });
  });
  test("error de red y tiempo agotado no revelan la URL ni el cuerpo", async () => {
    const network = await createFetchText(fetchOf(() => Promise.reject(new Error("connect to https://secret.invalid failed"))))("https://x.invalid/a", limits);
    expect(network).toEqual({ ok: false, code: "network" });
    const timeout = await createFetchText(fetchOf(() => Promise.reject(Object.assign(new Error("t"), { name: "TimeoutError" }))))("https://x.invalid/a", limits);
    expect(timeout).toEqual({ ok: false, code: "timeout" });
  });
  test("no envía credenciales y no sigue redirecciones", async () => {
    let seen: RequestInit | undefined;
    await createFetchText((async (_url: string, init?: RequestInit) => {
      seen = init;
      return new Response("{}");
    }) as unknown as typeof fetch)("https://x.invalid/a", limits);
    expect(seen?.redirect).toBe("error");
    expect(Object.keys(seen?.headers ?? {}).sort()).toEqual(["Accept", "User-Agent"]);
  });
});
