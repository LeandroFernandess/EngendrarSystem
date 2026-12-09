import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  retries: 0,
  use: {
    baseURL: "http://localhost:8000",
    trace: "retain-on-failure",
  },
  webServer: {
    command:
      "cd .. && docker compose -f docker-compose.yml -f docker-compose.e2e.yml up -d app",
    url: "http://localhost:8000/health/",
    reuseExistingServer: true,
    timeout: 120_000,
  },
  reporter: [["list"]],
});
