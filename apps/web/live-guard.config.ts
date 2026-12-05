import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./features/landing",
  testMatch: "live-guard.pw.ts",
  workers: 1,
  use: { baseURL: process.env.LIVE_GUARD_URL ?? "http://127.0.0.1:3298", browserName: "chromium" },
  webServer: {
    command: process.env.LIVE_GUARD_COMMAND ?? "bun run dev --hostname 127.0.0.1 --port 3298",
    env: { NEXT_DIST_DIR: ".next-live-guard" },
    url: process.env.LIVE_GUARD_URL ?? "http://127.0.0.1:3298",
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
