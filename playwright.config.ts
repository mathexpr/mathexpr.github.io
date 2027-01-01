import { defineConfig } from "@playwright/test";

// E2E tests run locally only (no CI, per project policy).
export default defineConfig({
  testDir: "e2e",
  timeout: 30_000,
  use: { baseURL: "http://localhost:4173" },
  webServer: {
    command: "./node_modules/.bin/pnpm run build && node scripts/serve.mjs",
    url: "http://localhost:4173",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
