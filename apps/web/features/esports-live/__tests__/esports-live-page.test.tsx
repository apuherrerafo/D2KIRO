import "@/test-support/happy-dom";

import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, test as bunTest } from "bun:test";
import { EsportsLivePage, SeriesDetailPage } from "..";
import { SYNTHETIC_SNAPSHOT } from "../fixtures";
import type { SnapshotLoader } from "../hooks";
import type { LiveSnapshot, SyntheticMode } from "../types";

afterEach(cleanup);

// Estas pruebas renderizan páginas completas (decenas de tarjetas con retratos canónicos). Aisladas tardan ~1 s; con la
// suite entera compitiendo por CPU superaban el tope de 5 s de bun sin que nada estuviera roto. El margen es solo de
// tiempo: ninguna aserción cambia.
const RENDER_TIMEOUT_MS = 20_000;
function test(name: string, fn: () => Promise<void>) {
  bunTest(name, fn, RENDER_TIMEOUT_MS);
}
const WAIT = { timeout: 10_000 };

async function ready(screen: ReturnType<typeof render>) {
  await waitFor(() => expect(screen.queryByTestId("live-loading")).toBeNull(), WAIT);
}

describe("página de LIVE con datos sintéticos", () => {
  test("rotula la demostración en la cabecera y separa en vivo confirmado de sin confirmar", async () => {
    const screen = render(<EsportsLivePage mode="ok" source="synthetic" tournament={null} view="live" />);
    await ready(screen);
    expect(screen.getByTestId("live-origin-synthetic").textContent).toContain("datos sintéticos");
    const confirmed = screen.getByTestId("live-confirmed");
    expect(confirmed.querySelectorAll('[data-testid="series-card"]')).toHaveLength(1);
    expect(screen.getByTestId("live-unconfirmed").querySelectorAll('[data-testid="series-card"]')).toHaveLength(4);
    // Con datos sintéticos, «en vivo» siempre se dibuja como ejemplo: nunca el indicador de partida real.
    const tones = [...screen.container.querySelectorAll('[data-testid="live-indicator"]')].map((node) => node.getAttribute("data-tone"));
    expect(tones.length).toBeGreaterThan(0);
    expect(tones.every((tone) => tone === "demo")).toBe(true);
  });

  test("las tarjetas usan los retratos canónicos y enlazan al detalle de cada serie", async () => {
    const screen = render(<EsportsLivePage mode="ok" source="synthetic" tournament={null} view="live" />);
    await ready(screen);
    const card = screen.getByTestId("live-confirmed").querySelector('[data-testid="series-card"]') as HTMLElement;
    expect(card.querySelectorAll(".chm-icon").length).toBe(5);
    expect(card.querySelector('[data-testid="series-open"]')?.getAttribute("href")).toBe("/esports-live/series/s-live-1");
  });

  test("cada sección es un enlace real con estado activo, y conserva el modo de la demostración", async () => {
    const screen = render(<EsportsLivePage mode="stale" source="synthetic" tournament={null} view="results" />);
    await ready(screen);
    const tabs = [...screen.getByTestId("live-tabs").querySelectorAll("a")];
    expect(tabs.map((tab) => tab.getAttribute("href"))).toEqual(["/esports-live?sim=stale", "/esports-live?view=upcoming&sim=stale", "/esports-live?view=results&sim=stale", "/esports-live?view=tournaments&sim=stale"]);
    expect(tabs.find((tab) => tab.getAttribute("aria-current") === "page")?.textContent).toBe("Resultados");
  });

  test("resultados en revisión van en su propio grupo, con su explicación", async () => {
    const screen = render(<EsportsLivePage mode="ok" source="synthetic" tournament={null} view="results" />);
    await ready(screen);
    expect(screen.getByTestId("results-disputed").textContent).toContain("no cuentan para el historial");
    expect(screen.getByTestId("results").querySelector('[data-series="s-res-3"]')).toBeNull();
  });

  test("el filtro de torneo de la URL se valida: uno inexistente muestra todos", async () => {
    const filtered = render(<EsportsLivePage mode="ok" source="synthetic" tournament="gtsc" view="upcoming" />);
    await ready(filtered);
    expect(filtered.getByTestId("upcoming").querySelectorAll('[data-testid="series-card"]')).toHaveLength(2);
    cleanup();
    const bogus = render(<EsportsLivePage mode="ok" source="synthetic" tournament="no-existe" view="upcoming" />);
    await ready(bogus);
    expect(bogus.getByTestId("upcoming").querySelectorAll('[data-testid="series-card"]').length).toBeGreaterThan(2);
  });

  test("torneos: un resumen por torneo con series", async () => {
    const screen = render(<EsportsLivePage mode="ok" source="synthetic" tournament={null} view="tournaments" />);
    await ready(screen);
    expect(screen.getByTestId("tournaments").querySelectorAll("[data-tournament]")).toHaveLength(4);
  });
});

describe("estados: carga, error, datos antiguos, vacío y fuente no disponible", () => {
  test("error con reintento: cuenta los intentos y se recupera", async () => {
    let calls = 0;
    const flaky: SnapshotLoader = async () => {
      calls += 1;
      if (calls === 1) throw new Error("caída");
      return SYNTHETIC_SNAPSHOT;
    };
    const screen = render(<EsportsLivePage loader={flaky} mode="ok" source="synthetic" tournament={null} view="live" />);
    await waitFor(() => expect(screen.getByTestId("live-error").getAttribute("role")).toBe("alert"), WAIT);
    expect(screen.getByTestId("live-error").textContent).toContain("Intentos: 1");
    fireEvent.click(screen.getByTestId("live-retry"));
    await waitFor(() => expect(screen.getByTestId("live-confirmed")).toBeTruthy(), WAIT);
    expect(calls).toBe(2);
  });

  test("datos antiguos: se muestran con el aviso de la última lectura correcta", async () => {
    const screen = render(<EsportsLivePage mode="stale" source="synthetic" tournament={null} view="live" />);
    await ready(screen);
    expect(screen.getByTestId("live-stale").textContent).toContain("Mostrando la última lectura correcta");
    expect(screen.getByTestId("live-confirmed")).toBeTruthy();
  });

  test("fuente vacía: lo dice en palabras", async () => {
    const screen = render(<EsportsLivePage mode="empty" source="synthetic" tournament={null} view="live" />);
    await ready(screen);
    expect(screen.getByTestId("live-source-empty").textContent).toContain("No hay series para mostrar");
  });

  test("flag encendido sin fuente certificada: no dibuja ni una serie ni el rótulo de demostración", async () => {
    let calls = 0;
    const spy: SnapshotLoader = async (mode: SyntheticMode): Promise<LiveSnapshot> => {
      calls += 1;
      return { ...SYNTHETIC_SNAPSHOT, series: mode === "ok" ? SYNTHETIC_SNAPSHOT.series : [] };
    };
    const screen = render(<EsportsLivePage loader={spy} mode="ok" source="real-unavailable" tournament={null} view="live" />);
    expect(screen.getByTestId("live-source-unavailable").textContent).toContain("todavía no está conectada");
    expect(screen.queryAllByTestId("series-card")).toHaveLength(0);
    expect(screen.queryByTestId("live-origin-synthetic")).toBeNull();
    await Promise.resolve();
    expect(calls).toBe(0);
  });
});

describe("detalle de una serie", () => {
  test("muestra el mapa actual con su draft parcial, bans en gris y la cobertura sintética", async () => {
    const screen = render(<SeriesDetailPage id="s-live-1" mode="ok" source="synthetic" />);
    await waitFor(() => expect(screen.getByTestId("series-detail")).toBeTruthy(), WAIT);
    expect(screen.getByRole("tab", { selected: true }).textContent).toBe("Mapa 2");
    expect(screen.getByTestId("draft-partial")).toBeTruthy();
    expect(screen.container.querySelectorAll('.chm-icon[data-banned="true"]').length).toBe(14);
    expect(screen.getByTestId("coverage").textContent).toContain("datos sintéticos");
    expect(screen.getByTestId("stream-unavailable")).toBeTruthy();
    expect(screen.queryByTestId("stream-link")).toBeNull();
  });

  test("las pestañas de mapas responden a clic y a las flechas del teclado", async () => {
    const screen = render(<SeriesDetailPage id="s-live-1" mode="ok" source="synthetic" />);
    await waitFor(() => expect(screen.getByTestId("series-detail")).toBeTruthy(), WAIT);
    fireEvent.click(screen.getByRole("tab", { name: "Mapa 1" }));
    expect(screen.getByTestId("stats").querySelectorAll("tbody tr").length).toBe(12);
    fireEvent.keyDown(screen.getByRole("tablist"), { key: "End" });
    expect(screen.getByRole("tab", { selected: true }).textContent).toBe("Mapa 3");
    expect(screen.getByTestId("map-pending")).toBeTruthy();
  });

  test("una serie en revisión explica por qué y el historial no cuenta resultados en disputa", async () => {
    const screen = render(<SeriesDetailPage id="s-res-3" mode="ok" source="synthetic" />);
    await waitFor(() => expect(screen.getByTestId("series-detail")).toBeTruthy(), WAIT);
    expect(screen.getByTestId("review-notes").textContent).toContain("Los proveedores se contradicen");
    expect(screen.getByTestId("h2h-none")).toBeTruthy();
  });

  test("un id desconocido dice «serie no encontrada» y ofrece volver", async () => {
    const screen = render(<SeriesDetailPage id="no-existe" mode="ok" source="synthetic" />);
    await waitFor(() => expect(screen.getByTestId("series-not-found")).toBeTruthy(), WAIT);
    expect(screen.getByTestId("live-back").getAttribute("href")).toBe("/esports-live");
  });

  test("la página tiene un único h1 y no salta niveles de encabezado", async () => {
    const screen = render(<SeriesDetailPage id="s-live-1" mode="ok" source="synthetic" />);
    await waitFor(() => expect(screen.getByTestId("series-detail")).toBeTruthy(), WAIT);
    const levels = [...screen.container.querySelectorAll("h1, h2, h3, h4")].map((node) => Number(node.tagName.slice(1)));
    expect(levels.filter((level) => level === 1)).toHaveLength(1);
    levels.forEach((level, index) => {
      if (index > 0) expect(level - levels[index - 1]).toBeLessThanOrEqual(1);
    });
  });
});
