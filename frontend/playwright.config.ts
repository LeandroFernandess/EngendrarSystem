import { defineConfig, devices } from "@playwright/test";

/**
 * Desktop specs run once, in Chromium. `lead-form-layout.spec.ts` also runs in
 * the "desktop-webkit" project (WebKit, 1440×900) to measure the native Safari
 * `<select>`, and in the two mobile projects for the one-column case. The
 * mobile spec (`mobile.spec.ts`, touch flows of RF-02 and RF-04) runs only in
 * the two mobile projects: "iPhone 13" (WebKit) and "Pixel 7" (Chromium), both
 * with touch and mobile emulation. WebKit needs `npx playwright install webkit` once.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  retries: 0,
  use: {
    baseURL: "http://localhost:8000",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", testIgnore: /mobile\.spec\.ts$/ },
    {
      name: "desktop-webkit",
      testMatch: /lead-form-layout\.spec\.ts$/,
      use: {
        ...devices["Desktop Safari"],
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: "iPhone 13",
      testMatch: /(mobile|lead-form-layout)\.spec\.ts$/,
      use: { ...devices["iPhone 13"] },
    },
    {
      name: "Pixel 7",
      testMatch: /(mobile|lead-form-layout)\.spec\.ts$/,
      use: { ...devices["Pixel 7"] },
    },
  ],
  webServer: {
    command:
      "cd .. && docker compose -f docker-compose.yml -f docker-compose.e2e.yml up -d app",
    url: "http://localhost:8000/health/",
    reuseExistingServer: true,
    timeout: 120_000,
  },
  reporter: [["list"]],
});
