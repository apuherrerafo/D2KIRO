import "@/test-support/happy-dom";

import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, test } from "bun:test";
import { LandingPage } from "./LandingPage";

afterEach(cleanup);

function renderHome() {
  const screen = render(<LandingPage motionMode="reduced" />);
  return { page: screen.getByTestId("landing-01b"), screen };
}

describe("Home pública para soft launch", () => {
  test("conserva el hero y ofrece la navegación pública requerida", () => {
    const { page } = renderHome();
    expect(page.querySelector('[data-section="hero"]')).not.toBeNull();
    expect(page.querySelector('[data-testid="draft-coming-soon"]')?.textContent).toContain("Coming Soon");

    const links = [...page.querySelectorAll('[data-testid="public-nav"] .ld-nav-links a, [data-testid="public-nav"] .ld-nav-sign-in')].map((link) => link.textContent?.trim());
    expect(links).toEqual(["Home", "Live", "Blog", "Discover", "Sign in"]);
  });

  test("presenta LIVE debajo del acceso temprano y permite contraer, ocultar y restaurar el widget", () => {
    const { page, screen } = renderHome();
    const sections = [...page.querySelectorAll("[data-section]")].map((section) => section.getAttribute("data-section"));
    expect(sections.indexOf("live")).toBe(sections.indexOf("early-access") + 1);
    expect(page.querySelector('[data-testid="live-launch-widget"]')).not.toBeNull();
    expect(page.querySelector('[data-testid="live-scoreboard-link"]')?.getAttribute("href")).toBe("/esports-live");

    fireEvent.click(screen.getByRole("button", { name: "Minimize LIVE" }));
    expect(page.querySelector('[data-testid="live-launch-widget"]')?.getAttribute("data-display")).toBe("minimized");

    fireEvent.click(screen.getByRole("button", { name: "Hide LIVE" }));
    expect(page.querySelector('[data-testid="live-launch-widget"]')).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Restore LIVE" }));
    expect(page.querySelector('[data-testid="live-launch-widget"]')).not.toBeNull();
  });

  test("deja límites de integración para publicidad, waitlist y analytics sin recoger datos", () => {
    const { page } = renderHome();
    expect(page.querySelector('[data-testid="ad-slot"]')?.getAttribute("aria-label")).toContain("Advertisement");
    expect(page.querySelector('[data-testid="waitlist-integration"] a')?.getAttribute("href")).toBe("/waitlist");
    expect(page.querySelector('[data-integration="analytics"]')).not.toBeNull();
    expect(page.querySelectorAll("form, input")).toHaveLength(0);
  });
});
