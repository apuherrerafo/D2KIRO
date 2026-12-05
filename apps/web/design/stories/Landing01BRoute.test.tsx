import "@/test-support/happy-dom";

import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { LandingPage } from "@/features/landing";
import { ENTRY_PATH, WAITLIST_PATH } from "@/features/landing/components/EntrySection";
import { FORBIDDEN_CLAIMS } from "@/features/landing/copy";
import { LANDING_METADATA } from "@/features/landing/metadata";
import { isHiddenForVisitor } from "@/components/nav-bar/NavBar";

// TSK-244: what the public route `/` must keep promising, independent of Storybook.
afterEach(cleanup);

const webRoot = join(import.meta.dir, "..", "..");
const pageSource = readFileSync(join(webRoot, "app", "page.tsx"), "utf8");

describe("Landing route `/`", () => {
  it("serves the same LandingPage Storybook renders, with no sign-up form", () => {
    expect(pageSource).toContain('import { LandingPage } from "@/features/landing"');
    expect(pageSource).toContain("<LandingPage siteKey=");
    expect(pageSource).toContain("LANDING_METADATA");
    expect(pageSource).not.toContain("onJoinWaitlist");
  });

  it("renders the current hero and links to the public information pages", () => {
    const screen = render(<LandingPage motionMode="reduced" />);
    const page = screen.getByTestId("landing-01b");
    expect(page.querySelector("#hero")).not.toBeNull();
    for (const path of ["/how-it-works", "/about", "/faq"]) expect(page.querySelector(`nav a[href="${path}"]`)).not.toBeNull();
    expect(page.querySelectorAll("h1")).toHaveLength(1);
  });

  it("declares itself in English", () => {
    const screen = render(<LandingPage motionMode="reduced" />);
    expect(screen.getByTestId("landing-01b").getAttribute("lang")).toBe("en");
  });

  it("keeps the sticky-nav offset on every anchor target", () => {
    const landing = readFileSync(join(webRoot, "features", "landing", "landing.css"), "utf8");
    const counterfactual = readFileSync(join(webRoot, "features", "landing", "counterfactual", "counterfactual.css"), "utf8");
    expect(landing).toMatch(/\.ld-section\s*\{[^}]*scroll-margin-top: 88px/);
    expect(landing).toMatch(/\.ld-memory\s*\{[^}]*scroll-margin-top: 56px/);
    expect(counterfactual).toMatch(/\.ld-cf\s*\{[^}]*scroll-margin-top: 56px/);
  });

  it("leaves the app shell nav out of the public landing", () => {
    expect(isHiddenForVisitor(false, "/")).toBe(true);
    expect(isHiddenForVisitor(true, "/")).toBe(false);
    expect(isHiddenForVisitor(false, "/login")).toBe(false);
  });
});

describe("Landing metadata", () => {
  it("is specific to the product and makes no forbidden claim", () => {
    const description = String(LANDING_METADATA.description);
    expect(String(LANDING_METADATA.title)).toContain("ggcopilot");
    expect(description).toContain("draft");
    expect(LANDING_METADATA.openGraph?.title).toBe(LANDING_METADATA.title as string);
    expect(LANDING_METADATA.openGraph?.description).toBe(description);
    expect(LANDING_METADATA.alternates?.canonical).toBe("/");
    for (const claim of FORBIDDEN_CLAIMS) expect(claim.test(`${String(LANDING_METADATA.title)} ${description}`)).toBe(false);
  });
});

describe("Landing entry", () => {
  it("offers the waitlist for the upcoming coach and keeps Steam sign-in for existing participants", () => {
    expect(ENTRY_PATH).toBe("/login");
    expect(WAITLIST_PATH).toBe("/waitlist");
    for (const file of ["components/LandingNav.tsx", "components/EntrySection.tsx"]) {
      expect(readFileSync(join(webRoot, "features", "landing", file), "utf8")).toContain("ENTRY_PATH");
    }
    const screen = render(<LandingPage motionMode="reduced" />);
    const text = screen.getByTestId("landing-01b").textContent ?? "";
    expect(/nothing you type here/i.test(text)).toBe(false);
    expect(text).toContain("Sign in with Steam");
    // No muerto: el enlace apunta a una ruta que existe, y la portada sigue sin pedir ningún dato.
    expect(screen.getByRole("button", { name: "Join the waitlist" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Sign in with Steam" })).toBeDefined();
    expect(existsSync(join(webRoot, "app", "waitlist", "page.tsx"))).toBe(true);
    expect(screen.getByTestId("landing-01b").querySelectorAll("form, input")).toHaveLength(0);
  });
});
