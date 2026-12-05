import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("landing and waitlist dialog remain accessible by keyboard", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("http://127.0.0.1:3216/");
  const open = page.getByRole("button", { name: "Join the waitlist" }).first();
  await open.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Join the waitlist" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel("Email", { exact: true })).toBeFocused();
  const results = await new AxeBuilder({ page }).include("dialog").analyze();
  expect(results.violations.map(({ id }) => id)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
});

test("landing has no automated accessibility violations", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("http://127.0.0.1:3216/");
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.map(({ id, nodes }) => ({ id, nodes: nodes.map(({ target }) => target) }))).toEqual([]);
});

test("mobile navigation opens with the keyboard and exposes section links", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("http://127.0.0.1:3216/");
  const menu = page.getByLabel("Section navigation");
  await menu.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".ld-nav-mobile").getByRole("link", { name: "How it works" })).toBeVisible();
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.map(({ id, nodes }) => ({ id, nodes: nodes.map(({ target }) => target) }))).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(page.locator(".ld-nav-mobile").getByRole("link", { name: "How it works" })).toBeHidden();
  await expect(menu).toBeFocused();
});

test("document language follows public pages and the Spanish login", async ({ page }) => {
  await page.goto("http://127.0.0.1:3216/faq");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.getByRole("button", { name: "Sign in with Steam" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await page.getByRole("navigation", { name: "ggcopilot" }).getByRole("link", { name: "ggcopilot home" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("public content and forms have no automated accessibility violations", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const path of ["/how-it-works", "/waitlist", "/waitlist/confirm", "/login"]) {
    await page.goto(`http://127.0.0.1:3216${path}`);
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations.map(({ id }) => id), path).toEqual([]);
  }
});
