import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: "live-guard.pw.ts",
  workers: 1,
  use: { baseURL: "http://127.0.0.1:3298", browserName: "chromium" },
  webServer: {
    command: "bun run dev --hostname 127.0.0.1 --port 3298",
    env: { NEXT_DIST_DIR: ".next-live-guard" },
    url: "http://127.0.0.1:3298",
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
