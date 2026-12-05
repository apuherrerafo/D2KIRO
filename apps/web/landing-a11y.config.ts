import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./features/landing",
  testMatch: "landing-a11y.pw.ts",
  workers: 1,
  use: { baseURL: process.env.LANDING_A11Y_URL ?? "http://127.0.0.1:3216", viewport: { width: 1280, height: 800 }, browserName: "chromium" },
});
