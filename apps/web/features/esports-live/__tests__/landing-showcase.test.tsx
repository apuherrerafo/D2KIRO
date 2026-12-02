import "@/test-support/happy-dom";

import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, test } from "bun:test";
import { LandingPage } from "@/features/landing";
import { FORBIDDEN_CLAIMS } from "@/features/landing/copy";

afterEach(cleanup);

function renderLanding() {
  const screen = render(<LandingPage motionMode="reduced" />);
  return screen.getByTestId("landing-01b");
}

describe("LIVE widget en la portada canónica", () => {
  test("el hero sigue abriendo la página y LIVE queda debajo de Early Access", () => {
    const page = renderLanding();
    const ids = [...page.querySelectorAll("[data-section]")].map((node) => node.getAttribute("data-section"));
    expect(ids[0]).toBe("hero");
    expect(ids.indexOf("live")).toBe(ids.indexOf("early-access") + 1);
  });

  test("LIVE enlaza al scoreboard existente y conserva el acceso de Draft Copilot separado", () => {
    const page = renderLanding();
    const live = page.querySelector('[data-section="live"]') as HTMLElement;
    const cta = live.querySelector('[data-testid="live-scoreboard-link"]') as HTMLAnchorElement;
    expect(cta.tagName).toBe("A");
    expect(cta.getAttribute("href")).toBe("/esports-live");
    expect(cta.textContent).toContain("scoreboard");
    expect(page.querySelector('[data-section="early-access"] [data-testid="landing-enter"]')).not.toBeNull();
  });

  test("la portada no hace afirmaciones prohibidas, no recoge datos y LIVE aparece en su barra", () => {
    const page = renderLanding();
    for (const claim of FORBIDDEN_CLAIMS) expect(claim.test(page.textContent ?? "")).toBe(false);
    expect(page.querySelector("form")).toBeNull();
    expect(page.querySelector('.ld-nav a[href="#live"]')?.textContent).toBe("Live");
  });
});
