import "@/test-support/happy-dom";

import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, test } from "bun:test";
import { LandingPage } from "@/features/landing";
import { FORBIDDEN_CLAIMS, LIVE_SHOWCASE, LIVE_SHOWCASE_LABELS } from "@/features/landing/copy";
import { EsportsLiveWidget } from "../EsportsLiveWidget";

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

  test("el contrato embebible conserva estados de fuente y permite reintentar", async () => {
    const failed = render(
      <EsportsLiveWidget
        copy={LIVE_SHOWCASE}
        exploreHref="/esports-live"
        labels={LIVE_SHOWCASE_LABELS}
        loader={async () => { throw new Error("offline"); }}
        source="synthetic"
      />,
    );
    await waitFor(() => expect(failed.container.querySelector('[data-live-state="error"]')).not.toBeNull());
    expect(failed.getByRole("button", { name: "Retry LIVE" })).toBeTruthy();

    cleanup();
    const unavailable = render(
      <EsportsLiveWidget
        copy={LIVE_SHOWCASE}
        exploreHref="/esports-live"
        labels={LIVE_SHOWCASE_LABELS}
        source="real-unavailable"
      />,
    );
    await waitFor(() => expect(unavailable.container.querySelector('[data-live-state="empty"]')).not.toBeNull());
  });
});
