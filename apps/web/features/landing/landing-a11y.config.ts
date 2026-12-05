import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: "landing-a11y.pw.ts",
  workers: 1,
  use: { viewport: { width: 1280, height: 800 }, browserName: "chromium" },
});
