import { expect, test } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

test("un visitante puede rechazar el consentimiento y conservar su elección", async ({ page }) => {
  await page.goto("/");
  const banner = page.getByRole("region", { name: "Preferencias de medición y publicidad" });
  await expect(banner).toBeVisible();
  await banner.getByRole("button", { name: /rechazar/i }).click();
  await expect(banner).toBeHidden();
  await page.reload();
  await expect(banner).toBeHidden();
});
