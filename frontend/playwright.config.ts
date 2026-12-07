import { defineConfig } from "@playwright/test";

/**
 * E2E against the Django server at :8000 (integration shell + React).
 * The webServer step reuses an already running `docker compose up app`.
 * A production-like run requires a frontend build first:
 *   npm --prefix frontend run build && docker compose restart app
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  retries: 0,
  use: {
    baseURL: "http://localhost:8000",
    trace: "retain-on-failure",
  },
  webServer: {
    // The e2e override serves the built manifest (VITE_DEV_MODE=False).
    command:
      "cd .. && docker compose -f docker-compose.yml -f docker-compose.e2e.yml up -d app",
    url: "http://localhost:8000/health/",
    reuseExistingServer: true,
    timeout: 120_000,
  },
  reporter: [["list"]],
});
