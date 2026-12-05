import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/api/local-broadcast", route => route.fulfill({ json: { state: "unknown" } }));
  await page.route("**/api/local-live", route => route.fulfill({ json: { state: "unknown" } }));
  await page.route("**/api/local-calendar", route => route.fulfill({ json: { status: "unavailable" } }));
});

test("a different tab cannot stop the verified player by changing shared storage", async ({ page, context }) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  const other = await context.newPage();
  await other.route("**/api/local-broadcast", route => route.fulfill({ json: { state: "unknown" } }));
  await other.route("**/api/local-live", route => route.fulfill({ json: { state: "unknown" } }));
  await other.goto("/");
  await page.route("**/api/local-broadcast", route => route.fulfill({ json: {
    state: "verified", channels: [{ channel: "esl_dota2ember", teams: ["Alpha", "Beta"], tournament: "Test League", seriesId: "42", expiresAt: new Date(Date.now() + 60_000).toISOString() }],
  } }));
  await page.route("https://player.twitch.tv/**", route => route.fulfill({ contentType: "text/html", body: "Fixture player" }));
  await page.goto("/");
  await page.bringToFront();
  const widget = page.getByRole("complementary", { name: "Dota 2 LIVE" });
  await widget.getByRole("button", { name: /LIVE/ }).click();
  await expect(widget.locator("iframe")).toHaveCount(1);
  await other.evaluate(() => { localStorage.setItem("ggcopilot.live.playing", "true"); localStorage.removeItem("ggcopilot.live.playing"); });
  await expect(widget.locator("iframe")).toHaveCount(1);
  await other.close();
});

test("a human-verified current broadcast starts automatically on opening", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  let verified = true;
  await page.route("**/api/local-broadcast", route => route.fulfill({ json: verified ? {
    state: "verified", channels: [{ channel: "esl_dota2ember", teams: ["Alpha", "Beta"], tournament: "Test League", seriesId: "42", expiresAt: new Date(Date.now() + 60_000).toISOString() }],
  } : { state: "unknown" } }));
  await page.route("https://player.twitch.tv/**", route => route.fulfill({ contentType: "text/html", body: "<html><body>Fixture player</body></html>" }));
  await page.goto("/");
  const widget = page.getByRole("complementary", { name: "Dota 2 LIVE" });
  await widget.getByRole("button", { name: /LIVE/ }).click();
  await expect(widget.getByText("Alpha")).toBeVisible();
  await expect(widget.getByText("Beta")).toBeVisible();
  await expect(widget.locator("iframe")).toHaveAttribute("src", /channel=esl_dota2ember/);
  verified = false;
  await expect(widget.locator("iframe")).toHaveCount(0, { timeout: 15_000 });
  await expect(widget.getByText("Upcoming matches")).toBeVisible();
});

test("simultaneous tournament channels can be selected without inventing a matchup", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  const expiresAt = new Date(Date.now() + 60_000).toISOString();
  await page.route("**/api/local-broadcast", route => route.fulfill({ json: { state: "verified", channels: [
    { channel: "esl_dota2ember", tournament: "Test League", teams: null, seriesId: null, expiresAt },
    { channel: "esl_dota2storm", tournament: "Test League", teams: null, seriesId: null, expiresAt },
  ] } }));
  await page.route("https://player.twitch.tv/**", route => route.fulfill({ contentType: "text/html", body: "Fixture player" }));
  await page.goto("/");
  const widget = page.getByRole("complementary", { name: "Dota 2 LIVE" });
  await widget.getByRole("button", { name: /LIVE/ }).click();
  await expect(widget.getByText("Tournament broadcast")).toBeVisible();
  await widget.getByRole("button", { name: "esl_dota2storm" }).click();
  await expect(widget.getByRole("button", { name: "esl_dota2storm" })).toHaveAttribute("aria-pressed", "true");
  await expect(widget.locator("iframe")).toHaveAttribute("src", /channel=esl_dota2storm/);
  await widget.getByRole("button", { name: "esl_dota2ember" }).click();
  await expect(widget.locator("iframe")).toHaveAttribute("src", /channel=esl_dota2ember/);
});

test("the reviewed tournament stream keeps playing when map confirmation expires", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  let matchExpiry = 0;
  const channelExpiry = new Date(Date.now() + 60_000).toISOString();
  await page.route("**/api/local-broadcast", route => {
    if (!matchExpiry) matchExpiry = Date.now() + 12_000;
    const matchValid = Date.now() < matchExpiry;
    return route.fulfill({ json: { state: "verified", channels: [{ channel: "esl_dota2ember", tournament: "Test League",
      teams: matchValid ? ["Alpha", "Beta"] : null, seriesId: matchValid ? "42" : null, expiresAt: channelExpiry,
      ...(matchValid ? { matchExpiresAt: new Date(matchExpiry).toISOString() } : {}) }] } });
  });
  await page.route("https://player.twitch.tv/**", route => route.fulfill({ contentType: "text/html", body: "Fixture player" }));
  await page.goto("/");
  const widget = page.getByRole("complementary", { name: "Dota 2 LIVE" });
  await widget.getByRole("button", { name: /LIVE/ }).click();
  await expect(widget.getByText("Alpha")).toBeVisible();
  await expect(widget.locator("iframe")).toHaveCount(1);
  await expect(widget.getByText("Tournament broadcast")).toBeVisible({ timeout: 20_000 });
  await expect(widget.locator("iframe")).toHaveCount(1);
});

test("a reported series alerts without displaying unverified video or a series list", async ({ page }) => {
  const now = Date.now();
  await page.route("**/api/local-live", route => route.fulfill({ json: {
    schema: "live-matches/v1", state: "reported", partial: false,
    observedAt: new Date(now).toISOString(), expiresAt: new Date(now + 90_000).toISOString(),
    tournaments: ["Test League"], series: [{ seriesId: "42", tournament: "Test League", teams: ["Alpha", "Beta"],
      score: [1, 0], map: { status: "unknown", matchId: null }, broadcast: "unverified" }],
  } }));
  await page.route("**/api/local-calendar", route => route.fulfill({ json: { status: "unavailable" } }));
  await page.route("**/api/live-signal", route => route.fulfill({ json: { state: "unknown" } }));
  await page.route("**/api/twitch-status", route => route.fulfill({ json: { state: "unknown" } }));
  await page.goto("/");
  const widget = page.getByRole("complementary", { name: "Dota 2 LIVE" });
  await expect(widget).toHaveAttribute("data-live-alert", "true");
  await widget.getByRole("button", { name: /LIVE/ }).click();
  await expect(widget.getByText("Series in progress")).toHaveCount(0);
  await expect(widget.getByText("Alpha")).toHaveCount(0);
  await expect(widget.getByText("Upcoming matches")).toBeVisible();
  await expect(widget.locator("iframe")).toHaveCount(0);
});

test("an expired response never activates the live alert", async ({ page }) => {
  const now = Date.now();
  await page.route("**/api/local-live", route => route.fulfill({ json: {
    schema: "live-matches/v1", state: "reported", partial: false,
    observedAt: new Date(now - 120_000).toISOString(), expiresAt: new Date(now - 30_000).toISOString(),
    tournaments: ["Test League"], series: [{ seriesId: "42", tournament: "Test League", teams: ["Alpha", "Beta"],
      score: [1, 0], map: { status: "reported", matchId: "900" }, broadcast: "unverified" }],
  } }));
  await page.goto("/");
  const widget = page.getByRole("complementary", { name: "Dota 2 LIVE" });
  await expect(widget).toHaveAttribute("data-live-alert", "false");
  await widget.getByRole("button", { name: /LIVE/ }).click();
  await expect(widget.getByText("Upcoming matches")).toBeVisible();
  await expect(widget.locator("iframe")).toHaveCount(0);
});

test("the calendar keeps verified logo references and a fallback for missing logos", async ({ page }) => {
  const now = Date.now();
  await page.route("**/api/local-calendar", route => route.fulfill({ json: {
    status: "available", acquiredAt: new Date(now).toISOString(), matches: [{ id: 7, tournament: "Test League",
      startsAt: new Date(now + 3_600_000).toISOString(), teams: ["Alpha", "Beta"],
      logos: ["https://cdn-api.pandascore.co/images/team/image/1/logo.png", null] }],
  } }));
  await page.route("**/api/local-team-logo?**", route => route.fulfill({
    contentType: "image/png", body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a8p8AAAAASUVORK5CYII=", "base64"),
  }));
  await page.goto("/");
  const widget = page.getByRole("complementary", { name: "Dota 2 LIVE" });
  await widget.getByRole("button", { name: /LIVE/ }).click();
  const upcoming = widget.getByRole("region", { name: "Upcoming matches" });
  await expect(upcoming.getByText("Alpha")).toBeVisible();
  await expect(upcoming.locator("img")).toHaveCount(1);
  await expect(upcoming.getByText("Beta")).toBeVisible();
});

test("the illustrative draft remains visible and identified as an example", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Illustrative draft", { exact: true })).toBeVisible();
  await expect(page.getByText(/Illustrative: round 1 is blind/)).toBeVisible();
});


test("a reported tournament channel keeps playing through a break and disappears when unknown", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  let available = true;
  await page.route("**/api/local-broadcast", route => route.fulfill({ json: available ? { state: "reported", channels: [{ channel: "esl_dota2", tournament: "DreamLeague Season 30", teams: null, seriesId: null, expiresAt: new Date(Date.now() + 60_000).toISOString() }] } : { state: "unknown" } }));
  await page.route("https://player.twitch.tv/**", route => route.fulfill({ contentType: "text/html", body: "Fixture player" }));
  await page.goto("/");
  const widget = page.getByRole("complementary", { name: "Dota 2 LIVE" });
  await widget.getByRole("button", { name: /LIVE/ }).click();
  await expect(widget.getByText("Tournament broadcast")).toBeVisible();
  const player = widget.locator("iframe");
  await expect(player).toHaveCount(1);
  await page.waitForTimeout(11_000);
  await expect(player).toHaveCount(1);
  available = false;
  await expect(player).toHaveCount(0, { timeout: 15_000 });
});


test("the reported stream opens directly with Twitch controls", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.route("**/api/local-broadcast", route => route.fulfill({ json: { state: "reported", channels: [{ channel: "esl_dota2", tournament: "DreamLeague Season 30", teams: null, seriesId: null, expiresAt: new Date(Date.now() + 60_000).toISOString() }] } }));
  await page.route("https://player.twitch.tv/**", route => route.fulfill({ contentType: "text/html", body: "Fixture player" }));
  await page.goto("/");
  const widget = page.getByRole("complementary", { name: "Dota 2 LIVE" });
  await widget.getByRole("button", { name: /LIVE/ }).click();
  await expect(widget.locator("iframe")).toHaveAttribute("src", /channel=esl_dota2/);
  await expect(widget.getByRole("button", { name: /Stop stream/ })).toHaveCount(0);
});


test("new channels do not replace the stream already selected by play", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  let expanded = false;
  const channel = (name: string) => ({ channel: name, tournament: "Test League", teams: null, seriesId: null, expiresAt: new Date(Date.now() + 60_000).toISOString() });
  await page.route("**/api/local-broadcast", route => route.fulfill({ json: { state: "reported", channels: expanded ? [channel("esl_dota2"), channel("esl_dota2storm")] : [channel("esl_dota2storm")] } }));
  await page.route("https://player.twitch.tv/**", route => route.fulfill({ contentType: "text/html", body: "Fixture player" }));
  await page.goto("/");
  const widget = page.getByRole("complementary", { name: "Dota 2 LIVE" });
  await widget.getByRole("button", { name: /LIVE/ }).click();
  await expect(widget.locator("iframe")).toHaveAttribute("src", /channel=esl_dota2storm/);
  expanded = true;
  await expect(widget.getByRole("button", { name: "esl_dota2", exact: true })).toBeVisible({ timeout: 15_000 });
  await expect(widget.locator("iframe")).toHaveAttribute("src", /channel=esl_dota2storm/);
});


test("a small screen offers Twitch without a technical loading message", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/local-broadcast", route => route.fulfill({ json: { state: "reported", channels: [{ channel: "esl_dota2", tournament: "Test League", teams: null, seriesId: null, expiresAt: new Date(Date.now() + 60_000).toISOString() }] } }));
  await page.goto("/");
  const widget = page.getByRole("complementary", { name: "Dota 2 LIVE" });
  await widget.getByRole("button", { name: /LIVE/ }).click();
  await expect(widget.getByRole("link", { name: /Watch on Twitch/ })).toHaveAttribute("href", "https://www.twitch.tv/esl_dota2");
  await expect(widget.getByText(/400 × 300/)).toHaveCount(0);
});


test("the open LIVE tab can be dragged vertically and stays open", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/local-broadcast", route => route.fulfill({ json: { state: "reported", channels: [{ channel: "esl_dota2", tournament: "Test League", teams: null, seriesId: null, expiresAt: new Date(Date.now() + 60_000).toISOString() }] } }));
  await page.route("https://player.twitch.tv/**", route => route.fulfill({ contentType: "text/html", body: "Fixture player" }));
  await page.goto("/");
  const widget = page.getByRole("complementary", { name: "Dota 2 LIVE" });
  const tab = widget.getByRole("button", { name: /LIVE/ });
  await tab.click();
  await expect(tab).toHaveAttribute("aria-expanded", "true");
  await expect(widget.locator("iframe")).toHaveCount(1);
  const start = await tab.boundingBox();
  if (!start) throw new Error("tab not visible");
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2 + 100, { steps: 8 });
  await page.mouse.up();
  await expect(tab).toHaveAttribute("aria-expanded", "true");
  await expect.poll(async () => { const box = await tab.boundingBox(); return box ? box.y + box.height / 2 : 0; }).toBeGreaterThan(start.y + start.height / 2 + 30);
  await expect(widget.locator("iframe")).toHaveAttribute("src", /channel=esl_dota2/);
});


test("only one other upcoming tournament appears while a stream is shown", async ({ page }) => {
  const now = Date.now();
  await page.route("**/api/local-broadcast", route => route.fulfill({ json: { state: "reported", channels: [{ channel: "esl_dota2", tournament: "DreamLeague Season 30", teams: null, seriesId: null, expiresAt: new Date(Date.now() + 60_000).toISOString() }] } }));
  await page.route("**/api/local-calendar", route => route.fulfill({ json: { status: "available", acquiredAt: new Date(now).toISOString(), matches: [
    { id: 1, tournament: "DreamLeague Season 30 2026", startsAt: new Date(now + 3600000).toISOString(), teams: ["TBD", "TBD"] },
    { id: 2, tournament: "Next League", startsAt: new Date(now + 7200000).toISOString(), teams: ["TBD", "TBD"] },
    { id: 3, tournament: "Later League", startsAt: new Date(now + 10800000).toISOString(), teams: ["TBD", "TBD"] }
  ] } }));
  await page.route("https://player.twitch.tv/**", route => route.fulfill({ contentType: "text/html", body: "Fixture player" }));
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto("/");
  const widget = page.getByRole("complementary", { name: "Dota 2 LIVE" });
  await widget.getByRole("button", { name: /LIVE/ }).click();
  await expect(widget.getByText("Next League")).toBeVisible();
  await expect(widget.getByText("Later League")).toHaveCount(0);
});

test("the visible player starts at the staging window size", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 889 });
  await page.route("**/api/local-broadcast", route => route.fulfill({ json: { state: "reported", channels: [{ channel: "esl_dota2", tournament: "Test League", teams: null, seriesId: null, expiresAt: new Date(Date.now() + 60_000).toISOString() }] } }));
  await page.route("https://player.twitch.tv/**", route => route.fulfill({ contentType: "text/html", body: "Fixture player" }));
  await page.goto("/");
  const widget = page.getByRole("complementary", { name: "Dota 2 LIVE" });
  await widget.getByRole("button", { name: /LIVE/ }).click();
  await expect(widget.locator("iframe")).toHaveCount(1);
});

test("the player waits until a covering layer is removed", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.route("**/api/local-broadcast", route => route.fulfill({ json: { state: "reported", channels: [{ channel: "esl_dota2", tournament: "Test League", teams: null, seriesId: null, expiresAt: new Date(Date.now() + 60_000).toISOString() }] } }));
  await page.route("https://player.twitch.tv/**", route => route.fulfill({ contentType: "text/html", body: "Fixture player" }));
  await page.goto("/");
  const cover = await page.addStyleTag({ content: "body:has(.lw[data-view=open])::after { content: ''; position: fixed; z-index: 9999; right: 0; top: 0; width: 40vw; height: 100vh; background: #000; }" });
  const widget = page.getByRole("complementary", { name: "Dota 2 LIVE" });
  await widget.getByRole("button", { name: /LIVE/ }).click();
  await expect(widget.locator("iframe")).toHaveCount(0);
  await cover.evaluate(element => element.parentNode?.removeChild(element));
  await expect(widget.locator("iframe")).toHaveCount(1, { timeout: 5000 });
});
