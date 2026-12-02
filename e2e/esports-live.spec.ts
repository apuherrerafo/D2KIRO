import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

// D2KIRO LIVE · integración real en el navegador: portada pública → widget de la proyección → scoreboard público;
// la beta protege Draft Copilot, no el contenido LIVE. El runtime E2E intercepta la única proyección Steam para
// verificar el rendering sin inventar datos ni llamar a servicios externos.
// Capturas opcionales: E2E_EVIDENCE_DIR (fuera del repo); sin la variable no se escribe nada.
const EVIDENCE_DIR = process.env.E2E_EVIDENCE_DIR;
const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };

async function capture(page: Page, name: string) {
  if (!EVIDENCE_DIR) return;
  mkdirSync(EVIDENCE_DIR, { recursive: true });
  await page.screenshot({ fullPage: true, path: join(EVIDENCE_DIR, `${name}.png`) });
}

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

// Cero red de terceros: los retratos del CDN de Valve se cortan (la vista cae al estado «sin arte» canónico). El único
// aviso que se tolera es el de ese recurso cortado; cualquier otro error de consola o de página hace fallar la prueba.
const BLOCKED_RESOURCE = /^Failed to load resource/;

async function isolate(page: Page) {
  const origin = new URL(process.env.E2E_BASE_URL ?? "http://127.0.0.1").origin;
  await page.route(isThirdParty(origin), abortRoute);
}

function isThirdParty(origin: string) {
  return function matches(url: URL): boolean {
    return url.origin !== origin;
  };
}

async function abortRoute(route: { abort: () => Promise<void> }) {
  await route.abort();
}

const LIVE_PROJECTION = {
  matches: [{
    steamMatchId: "e2e-live-1",
    leagueId: 42,
    firstObservedAt: "2030-01-02T12:00:00Z",
    dataStatus: "available",
    latest: {
      gameTimeSeconds: 1234,
      radiantScore: 18,
      direScore: 12,
      radiantNetWorth: 50_000,
      direNetWorth: 44_000,
      presentation: {
        teams: { radiant: { name: "Radiant E2E" }, dire: { name: "Dire E2E" } },
        bestOf: 3,
        seriesWins: { radiant: 1, dire: 0 },
        draft: { picks: { radiant: [1, 2], dire: [3] }, bans: { radiant: [4], dire: [5] } },
      },
      players: [{ side: "radiant", playerSlot: 0, heroId: 1, kills: 4, deaths: 2, assists: 7, goldPerMin: 420, xpPerMin: 510, netWorth: 12_000 }],
    },
  }],
};

async function fulfillLiveProjection(route: { fulfill: (response: { contentType: string; body: string }) => Promise<void> }) {
  await route.fulfill({ contentType: "application/json", body: JSON.stringify(LIVE_PROJECTION) });
}

async function mockLiveProjection(page: Page) {
  await page.route("**/engine/api/esports/live", fulfillLiveProjection);
}

function watchConsole(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" && !BLOCKED_RESOURCE.test(message.text())) errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

test.beforeEach(async ({ page }) => {
  await isolate(page);
});

test.describe("visitante: la portada y LIVE son públicos", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  for (const viewport of [DESKTOP, MOBILE]) {
    test(`widget de LIVE y CTA público (${viewport.width}px)`, async ({ page }) => {
      const errors = watchConsole(page);
      await page.setViewportSize(viewport);
      await page.goto("/");
      const hero = page.locator('[data-section="hero"]');
      await expect(hero).toBeVisible();
      const live = page.locator('[data-section="live"]');
      await live.scrollIntoViewIfNeeded();
      await expect(live.getByTestId("live-launch-widget")).toBeVisible();
      await expect(live.getByTestId("showcase-demo-pill")).toHaveCount(0);
      await expect(live.getByTestId("live-scoreboard-link")).toHaveAttribute("href", "/esports-live");
      await expectNoHorizontalScroll(page);
      await capture(page, `${viewport.width}-landing`);
      await live.getByTestId("live-scoreboard-link").click();
      await page.waitForURL("**/esports-live");
      await expect(page.getByTestId("esports-live-page")).toBeVisible();
      expect(errors).toEqual([]);
    });
  }

  test("las rutas de LIVE se abren sin sesión, incluso por URL directa", async ({ page }) => {
    await page.goto("/esports-live");
    expect(new URL(page.url()).pathname).toBe("/esports-live");
    await expect(page.getByTestId("esports-live-page")).toBeVisible();
    await page.goto("/esports-live/series/s-live-1");
    expect(new URL(page.url()).pathname).toBe("/esports-live/series/s-live-1");
    await expect(page.getByRole("heading", { name: "Detalle de la serie" })).toBeVisible();
  });
});

test.describe("miembro de la beta: LIVE dentro del producto", () => {
  test("LIVE consume la proyección real del collector y conserva el scoreboard en el detalle", async ({ page }) => {
    const errors = watchConsole(page);
    await page.setViewportSize(DESKTOP);
    await mockLiveProjection(page);
    await page.goto("/esports-live");
    const root = page.getByTestId("esports-live-page");
    await expect(root).toHaveAttribute("data-source", "real");
    await expect(page.getByTestId("live-source-unavailable")).toHaveCount(0);
    await expect(page.getByTestId("live-source-scope")).toContainText("Steam GetLiveLeagueGames");
    await expect(page.getByTestId("live-unconfirmed").getByTestId("series-card")).toHaveCount(1);
    await expect(page.locator('.ap-nav-link[href="/esports-live"]')).toHaveAttribute("aria-current", "page");
    await capture(page, "1440-esports-live");

    await page.getByTestId("live-unconfirmed").locator('[data-series="e2e-live-1"]').getByTestId("series-open").click();
    await page.waitForURL("**/esports-live/series/e2e-live-1");
    await expect(page.getByTestId("series-detail")).toBeVisible();
    await page.getByRole("tab", { name: "Mapa en curso" }).click();
    await expect(page.getByTestId("stats")).toBeVisible();
    await expect(page.locator('.chm-icon[data-banned="true"]')).toHaveCount(2);
    await expect(page.getByTestId("no-stream")).toBeVisible();
    await capture(page, "1440-series-detail");

    await page.getByTestId("live-back").click();
    await page.waitForURL("**/esports-live");
    expect(errors).toEqual([]);
  });

  test("próximas y resultados declaran la brecha de la fuente, sin fabricar series", async ({ page }) => {
    await mockLiveProjection(page);
    await page.goto("/esports-live?view=upcoming");
    await expect(page.getByTestId("live-source-scope")).toContainText("calendario verificable");
    await expect(page.getByTestId("upcoming-empty")).toBeVisible();
    await page.getByTestId("live-tabs").getByRole("link", { name: "Resultados" }).click();
    await expect(page.getByTestId("live-source-scope")).toContainText("no confirma el cierre");
    await expect(page.getByTestId("results-empty")).toBeVisible();
  });

  test("un fallo de la proyección muestra error y permite reintentar", async ({ page }) => {
    await page.route("**/engine/api/esports/live", abortRoute);
    await page.goto("/esports-live");
    await expect(page.getByTestId("live-error")).toHaveAttribute("role", "alert");
    await page.getByTestId("live-retry").click();
    await expect(page.getByTestId("live-error")).toContainText("Intentos: 2");
  });

  test("móvil 390 px: listado y detalle sin scroll horizontal, con la navegación del producto", async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await mockLiveProjection(page);
    await page.goto("/esports-live");
    await expect(page.getByTestId("live-unconfirmed")).toBeVisible();
    await expect(page.locator('.ap-nav-link[href="/esports-live"]')).toBeVisible();
    await expectNoHorizontalScroll(page);
    await capture(page, "390-esports-live");
    await page.goto("/esports-live/series/e2e-live-1");
    await expect(page.getByTestId("series-detail")).toBeVisible();
    await expectNoHorizontalScroll(page);
    await capture(page, "390-series-detail");
  });
});
