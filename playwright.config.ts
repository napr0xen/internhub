import { defineConfig, devices } from "@playwright/test";

// Runs against the production build (`npm run test:e2e` builds first) on its own fresh database.
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  use: { baseURL: "http://localhost:3100", trace: "retain-on-failure", ...devices["Desktop Chrome"] },
  webServer: {
    command: "node tests/e2e/server.ts",
    url: "http://localhost:3100/api/health",
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
