import "@/test-support/happy-dom";

import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "bun:test";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { FORBIDDEN_CLAIMS } from "@/features/landing/copy";
import { LandingPage } from "@/features/landing";

afterEach(cleanup);

const root = join(import.meta.dir, "..", "..", "features", "landing");
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sources(path) : [path];
  });
}
const css = readFileSync(join(root, "landing.css"), "utf8");

function renderPage() {
  const screen = render(<LandingPage motionMode="reduced" />);
  return { screen, page: screen.getByTestId("landing-01b") };
}

describe("Home de soft launch", () => {
  it("keeps the existing draft hero first and replaces the long lower story with the launch narrative", () => {
    const { page } = renderPage();
    const ids = [...page.querySelectorAll("[data-section]")].map((node) => node.getAttribute("data-section"));
    expect(ids).toEqual(["hero", "early-access", "live", "draft-copilot"]);
    expect(page.querySelector('[data-testid="hero-story"]')).not.toBeNull();
    expect(page.querySelector('[data-testid="draft-coming-soon"]')?.textContent).toContain("Coming Soon");
    expect(page.querySelectorAll("h1")).toHaveLength(1);
  });

  it("keeps a valid heading hierarchy and communicates every future surface without a form", () => {
    const { page } = renderPage();
    const levels = [...page.querySelectorAll("h1, h2, h3, h4")].map((node) => Number(node.tagName.slice(1)));
    levels.forEach((level, index) => {
      if (index > 0) expect(level - levels[index - 1]).toBeLessThanOrEqual(1);
    });
    for (const phrase of ["Hero pools", "synergies and counters", "Patch Analysis", "Pro Scene", "editorial", "Community Feed"]) {
      expect(page.textContent).toContain(phrase);
    }
    expect(page.querySelector("form")).toBeNull();
    expect(page.querySelector("input")).toBeNull();
  });

  it("makes no forbidden claim and keeps design tokens in the landing stylesheet", () => {
    const { page } = renderPage();
    for (const claim of FORBIDDEN_CLAIMS) expect(claim.test(page.textContent ?? "")).toBe(false);
    expect(/#[0-9a-fA-F]{3,8}\b/.test(css)).toBe(false);
    expect(/(^|[{;]\s*)--(?!ld-)[a-z][a-z-]*\s*:/m.test(css)).toBe(false);
    expect(css.includes("infinite")).toBe(false);
  });
});

describe("Home uses existing design boundaries", () => {
  it("uses no local HTML injection or engine import", () => {
    const code = sources(root).filter((file) => file.endsWith(".tsx")).map((file) => readFileSync(file, "utf8")).join("\n");
    expect(code.includes("dangerouslySetInnerHTML")).toBe(false);
    expect(/apps\/engine|from "\.\.\/\.\.\/\.\.\/engine/.test(code)).toBe(false);
  });
});
