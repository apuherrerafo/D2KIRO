import { describe, expect, test } from "bun:test";
import { SYNTHETIC_SNAPSHOT } from "../fixtures";
import { safeTeamLogo } from "../media";
import { pickShowcase, showcaseStateOf } from "../showcase-model";
import { sideLabel } from "../side";
import { isRealDataEnabled, loadSyntheticSnapshot, parseSyntheticMode, readRealDataFlag, REAL_DATA_FLAG, resolveSourceKind, SyntheticLoadError } from "../source";
import type { LiveSnapshot } from "../types";

describe("selección del Showcase", () => {
  test("prioriza la serie en vivo confirmada", () => {
    expect(pickShowcase(SYNTHETIC_SNAPSHOT)).toMatchObject({ kind: "live", tournament: "Synthetic Masters", series: { id: "s-live-1" } });
  });

  test("sin series en vivo, la próxima programada; sin próximas, el último resultado firme (nunca uno en revisión)", () => {
    const noLive: LiveSnapshot = { ...SYNTHETIC_SNAPSHOT, series: SYNTHETIC_SNAPSHOT.series.filter((series) => series.status !== "LIVE") };
    expect(pickShowcase(noLive)?.kind).toBe("upcoming");
    expect(pickShowcase(noLive)?.series.id).toBe("s-up-10");
    const onlyDone: LiveSnapshot = { ...SYNTHETIC_SNAPSHOT, series: SYNTHETIC_SNAPSHOT.series.filter((series) => series.status === "FINISHED") };
    const result = pickShowcase(onlyDone);
    expect(result?.kind).toBe("result");
    expect(result?.series.verification).not.toBe("REVIEW");
    expect(result?.series.id).toBe("s-res-1");
  });

  test("un error de carga se muestra como «sin datos», nunca como error técnico; conserva el origen", () => {
    expect(showcaseStateOf({ phase: "loading" })).toEqual({ kind: "loading" });
    expect(showcaseStateOf({ phase: "error" })).toEqual({ kind: "empty" });
    expect(showcaseStateOf({ phase: "ready", data: { ...SYNTHETIC_SNAPSHOT, series: [] } })).toEqual({ kind: "empty" });
    const ready = showcaseStateOf({ phase: "ready", data: SYNTHETIC_SNAPSHOT });
    expect(ready.kind).toBe("ready");
    if (ready.kind === "ready") expect(ready.origin).toBe("synthetic");
  });
});

describe("flag de datos reales (apagado por defecto)", () => {
  test("solo \"true\" exacto lo enciende", () => {
    expect(isRealDataEnabled(undefined)).toBe(false);
    for (const value of ["", "1", "TRUE", "yes", "on", " true", "false"]) expect(isRealDataEnabled(value)).toBe(false);
    expect(isRealDataEnabled("true")).toBe(true);
  });

  test("sin variable, la fuente es la demostración sintética", () => {
    expect(readRealDataFlag({})).toBe(false);
    expect(resolveSourceKind(readRealDataFlag({}))).toBe("synthetic");
  });

  test("encenderlo no conecta nada: no hay fuente real certificada, la página dice «no conectada»", () => {
    expect(resolveSourceKind(readRealDataFlag({ [REAL_DATA_FLAG]: "true" }))).toBe("real-unavailable");
  });

  test("el flag no es público: no lleva prefijo NEXT_PUBLIC_", () => {
    expect(REAL_DATA_FLAG.startsWith("NEXT_PUBLIC_")).toBe(false);
  });
});

describe("demostración sintética", () => {
  test("los modos de la URL solo eligen un estado del fixture; un valor desconocido es «ok»", () => {
    expect(parseSyntheticMode("error")).toBe("error");
    expect(parseSyntheticMode("stale")).toBe("stale");
    expect(parseSyntheticMode("v1")).toBe("ok");
    expect(parseSyntheticMode(null)).toBe("ok");
  });

  test("carga sin red y siempre rotulada como sintética", async () => {
    const data = await loadSyntheticSnapshot("ok");
    expect(data.origin).toBe("synthetic");
    expect(data.series.length).toBeGreaterThan(0);
    expect((await loadSyntheticSnapshot("empty")).series).toEqual([]);
    await expect(loadSyntheticSnapshot("error")).rejects.toBeInstanceOf(SyntheticLoadError);
  });

  test("el fixture no inventa lados: ninguna serie sintética dice Radiant o Dire", () => {
    for (const series of SYNTHETIC_SNAPSHOT.series) expect(series.sidesKnown).toBe(false);
    const series = SYNTHETIC_SNAPSHOT.series[0];
    expect(sideLabel(series, 0)).toEqual({ side: 0, text: "Izquierda", glyph: "A", known: false });
    expect(sideLabel({ sidesKnown: true }, 1)).toEqual({ side: 1, text: "Dire", glyph: "▼", known: true });
  });

  test("ninguna transmisión del fixture es un destino real", () => {
    for (const series of SYNTHETIC_SNAPSHOT.series) {
      if (series.streamUrl !== null) expect(new URL(series.streamUrl).hostname.endsWith(".invalid")).toBe(true);
    }
  });
});

describe("logos de equipo", () => {
  test("solo https y hosts del CDN de Steam", () => {
    expect(safeTeamLogo("https://steamcdn-a.akamaihd.net/apps/dota2/images/team_logos/1.png")).toBe("https://steamcdn-a.akamaihd.net/apps/dota2/images/team_logos/1.png");
    expect(safeTeamLogo("http://steamcdn-a.akamaihd.net/x.png")).toBeNull();
    expect(safeTeamLogo("https://evil.example/x.png")).toBeNull();
    expect(safeTeamLogo("data:image/png;base64,AAAA")).toBeNull();
    expect(safeTeamLogo(null)).toBeNull();
  });
});
