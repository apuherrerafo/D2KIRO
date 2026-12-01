import "@/test-support/happy-dom";

import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, test } from "bun:test";
import { LandingPage } from "@/features/landing";
import { FORBIDDEN_CLAIMS, LIVE_SHOWCASE } from "@/features/landing/copy";
import { LIVE_PATH } from "@/features/landing/components/LiveSection";

afterEach(cleanup);

function renderLanding() {
  const screen = render(<LandingPage motionMode="reduced" />);
  return screen.getByTestId("landing-01b");
}

describe("LIVE Showcase en la portada canónica", () => {
  test("COACH sigue abriendo la página: el hero va primero y LIVE vive después de la propuesta, antes del cierre", () => {
    const page = renderLanding();
    const ids = [...page.querySelectorAll("[data-section]")].map((node) => node.getAttribute("data-section"));
    expect(ids[0]).toBe("hero");
    expect(ids.indexOf("live")).toBe(ids.indexOf("proposition") + 1);
    expect(ids.indexOf("live")).toBe(ids.indexOf("entry") - 1);
  });

  test("el CTA de LIVE es un enlace a la ruta protegida, separado del CTA de COACH (Steam)", () => {
    const page = renderLanding();
    const live = page.querySelector('[data-section="live"]') as HTMLElement;
    const cta = live.querySelector('[data-testid="showcase-cta"]') as HTMLAnchorElement;
    expect(cta.tagName).toBe("A");
    expect(cta.getAttribute("href")).toBe("/esports-live");
    expect(LIVE_PATH).toBe("/esports-live");
    expect(cta.textContent).toContain(LIVE_SHOWCASE.cta);
    // El único compromiso primario sigue siendo el de COACH: la sección LIVE no trae ningún ActionPrimary ni botón.
    expect(live.querySelector('[data-testid="landing-enter"]')).toBeNull();
    expect(live.querySelector("button")).toBeNull();
    expect(page.querySelector('[data-section="entry"] [data-testid="landing-enter"]')).not.toBeNull();
  });

  test("la serie del escenario se rotula como sintética y nunca como partida real en vivo", () => {
    const page = renderLanding();
    const live = page.querySelector('[data-section="live"]') as HTMLElement;
    expect(live.querySelector('[data-testid="showcase-demo-pill"]')?.textContent).toBe("DEMO · SYNTHETIC DATA");
    expect(live.querySelector('[data-testid="showcase-demo-note"]')?.textContent).toContain("made up");
    expect(live.querySelector('[data-testid="showcase-match"]')?.getAttribute("data-origin")).toBe("synthetic");
    const tones = [...live.querySelectorAll('[data-testid="live-indicator"]')].map((node) => node.getAttribute("data-tone"));
    expect(tones).toEqual(["demo"]);
    expect(live.querySelector('[data-testid="showcase-availability"]')?.textContent).toContain("not public yet");
  });

  test("reutiliza las piezas de LIVE (marcador, mapas, tira de picks con retratos canónicos), en el idioma de la portada", () => {
    const page = renderLanding();
    const live = page.querySelector('[data-section="live"]') as HTMLElement;
    expect(live.querySelector('[data-testid="map-pips"]')?.getAttribute("aria-label")).toBe("Maps in the series");
    expect(live.querySelector('[data-testid="draft-strip"]')?.querySelectorAll(".chm-icon").length).toBe(5);
    expect(live.querySelector('[data-testid="series-score"]')?.getAttribute("aria-label")).toBe("Score 1 to 0");
    expect(live.textContent).not.toMatch(/Mapa |Marcador |EN VIVO/);
  });

  test("la portada no hace afirmaciones prohibidas, no recoge datos y LIVE aparece en su barra", () => {
    const page = renderLanding();
    for (const claim of FORBIDDEN_CLAIMS) expect(claim.test(page.textContent ?? "")).toBe(false);
    expect(page.querySelector("form")).toBeNull();
    expect(page.querySelector('.ld-nav a[href="#live"]')?.textContent).toBe("LIVE");
  });
});
