import { describe, expect, test } from "bun:test";
import { SYNTHETIC_SNAPSHOT, TEAMS } from "../fixtures";
import {
  defaultMapNumber,
  finishedSeries,
  formatBestOf,
  formatClock,
  formatDateTime,
  groupByDay,
  headToHead,
  isConfirmed,
  leadBarPercent,
  liveSeries,
  resolveTournamentFilter,
  reviewCodeLabel,
  safeExternalUrl,
  tournamentSummaries,
  upcomingSeries,
} from "../selectors";
import type { Series } from "../types";

const { series: ALL, tournaments } = SYNTHETIC_SNAPSHOT;

function ids(list: readonly Series[]): string[] {
  return list.map((series) => series.id);
}

describe("verificación", () => {
  test("solo CROSS_CONFIRMED y MANUAL_VERIFIED son confirmadas", () => {
    expect(isConfirmed("CROSS_CONFIRMED")).toBe(true);
    expect(isConfirmed("MANUAL_VERIFIED")).toBe(true);
    expect(isConfirmed("PROVIDER_REPORTED")).toBe(false);
    expect(isConfirmed("REVIEW")).toBe(false);
  });

  test("traduce los códigos de revisión, incluido el desajuste de formato", () => {
    expect(reviewCodeLabel("CONTRADICTION")).toBe("Los proveedores se contradicen");
    expect(reviewCodeLabel("BESTOF_MISMATCH(3!=5)")).toBe("Formato distinto (3!=5)");
    expect(reviewCodeLabel("DESCONOCIDO")).toBe("DESCONOCIDO");
  });
});

describe("en vivo", () => {
  test("una serie en vivo con avisos o sin verificar nunca cuenta como confirmada", () => {
    const { confirmed, unconfirmed } = liveSeries(ALL);
    expect(ids(confirmed)).toEqual(["s-live-1"]);
    expect(ids(unconfirmed).sort()).toEqual(["s-live-2", "s-live-3", "s-live-5"]);
    expect(ids([...confirmed, ...unconfirmed])).not.toContain("s-live-4"); // Dato desactualizado.
  });
});

describe("próximas y resultados", () => {
  test("las próximas incluyen las aplazadas, van en orden y respetan el filtro de torneo", () => {
    const all = upcomingSeries(ALL, null);
    expect(all.every((series) => series.status === "SCHEDULED" || series.status === "POSTPONED")).toBe(true);
    expect(all[all.length - 1]?.id).toBe("s-up-11");
    expect(upcomingSeries(ALL, "gtsc").map((series) => series.id)).toEqual(["s-up-6", "s-up-7"]);
  });

  test("agrupa por día y deja las series sin fecha en su propio grupo", () => {
    const groups = groupByDay(upcomingSeries(ALL, null));
    expect(groups[0]?.key).toBe("2026-12-02");
    expect(groups[groups.length - 1]?.key).toBe("sin-fecha");
  });

  test("los resultados en revisión van aparte y no se mezclan con los firmes", () => {
    const { settled, disputed } = finishedSeries(ALL, null);
    expect(ids(disputed).sort()).toEqual(["s-res-3", "s-res-3b"]);
    expect(settled.some((series) => series.verification === "REVIEW")).toBe(false);
    expect(settled[0]?.id).toBe("s-res-1");
  });

  test("el historial excluye la propia serie y los resultados en disputa", () => {
    const record = headToHead(ALL, TEAMS.aurora, TEAMS.borealis, "s-live-1");
    expect(record.total).toBe(2);
    expect(record.wins).toEqual([0, 2]);
    expect(headToHead(ALL, TEAMS.aurora, TEAMS.cinder).total).toBe(0);
  });

  test("resume cada torneo con sus conteos y omite los que no tienen series", () => {
    const summaries = tournamentSummaries(ALL, [...tournaments, { id: "vacio", name: "Sin series" }]);
    expect(summaries.map((summary) => summary.tournament.id)).not.toContain("vacio");
    expect(summaries.find((summary) => summary.tournament.id === "sm")).toEqual({ tournament: { id: "sm", name: "Synthetic Masters" }, live: 1, upcoming: 4, finished: 4 });
  });

  test("un filtro de torneo que no existe se trata como «todos»", () => {
    expect(resolveTournamentFilter("sm4", tournaments)).toBe("sm4");
    expect(resolveTournamentFilter("<script>", tournaments)).toBeNull();
    expect(resolveTournamentFilter(null, tournaments)).toBeNull();
  });
});

describe("formato", () => {
  test("reloj, formato de serie y fechas", () => {
    expect(formatClock(1118)).toBe("18:38");
    expect(formatClock(-90)).toBe("-1:30");
    expect(formatClock(null)).toBe("—");
    expect(formatBestOf(3)).toBe("BO3");
    expect(formatBestOf(null)).toBe("BO?");
    expect(formatDateTime(null, "Horario por confirmar")).toBe("Horario por confirmar");
    expect(formatDateTime("2026-12-06T12:00:00Z", "x")).toContain("12:00 UTC");
  });

  test("la barra de ventaja nunca desaparece ni se desborda", () => {
    expect(leadBarPercent(100)).toBe(6);
    expect(leadBarPercent(-10_000)).toBe(50);
    expect(leadBarPercent(90_000)).toBe(100);
  });

  test("el mapa por defecto es el actual o el último terminado", () => {
    const live = ALL.find((series) => series.id === "s-live-1") as Series;
    const done = ALL.find((series) => series.id === "s-res-1") as Series;
    expect(defaultMapNumber(live)).toBe(2);
    expect(defaultMapNumber(done)).toBe(2);
  });
});

describe("enlaces externos", () => {
  test("solo https y nunca un dominio reservado o de ejemplo", () => {
    expect(safeExternalUrl("https://www.twitch.tv/dota2")).toBe("https://www.twitch.tv/dota2");
    expect(safeExternalUrl("https://streams.example.invalid/x")).toBeNull();
    expect(safeExternalUrl("https://example.com/x")).toBeNull();
    expect(safeExternalUrl("http://www.twitch.tv/dota2")).toBeNull();
    expect(safeExternalUrl("javascript:alert(1)")).toBeNull();
    expect(safeExternalUrl("no es una url")).toBeNull();
    expect(safeExternalUrl(null)).toBeNull();
  });
});
