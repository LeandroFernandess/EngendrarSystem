import { defineConfig, devices } from "@playwright/test";

/**
 * Desktop specs run once, in Chromium. `lead-form-layout.spec.ts` also runs in
 * the "desktop-webkit" project (WebKit, 1440×900) to measure the native Safari
 * `<select>`, and in the two mobile projects for the one-column case. The
 * mobile spec (`mobile.spec.ts`, touch flows of and) runs only in
 * the two mobile projects: "iPhone 13" (WebKit) and "Pixel 7" (Chromium), both
 * with touch and mobile emulation. WebKit needs `npx playwright install webkit` once.
 *
 * The suite starts its own Node server on `E2E_PORT` (default 3000) with the
 * production build of the front-end (`npm run build` first), or reuses a
 * server already listening there. Set another port when a development server
 * (`VITE_DEV_MODE=true`) holds 3000. The server gets synthetic settings and
 * the in-memory e-mail backend, so no test ever sends a real e-mail.
 */
const port = process.env.E2E_PORT ?? "3000";

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  retries: 0,
  // Timing assertions need a quiet runner; CI runs the suite serially.
  workers: process.env.CI ? 1 : undefined,
  use: {
    baseURL: `http://localhost:${port}`,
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
    command: "cd .. && npx tsx server/index.ts",
    env: {
      NODE_ENV: "development",
      PORT: port,
      VITE_DEV_MODE: "false",
      SITE_URL: `http://localhost:${port}`,
      ALLOWED_HOSTS: "localhost,127.0.0.1",
      CSRF_TRUSTED_ORIGINS: "",
      SECURE_SSL_REDIRECT: "false",
      CSRF_COOKIE_SECURE: "false",
      EMAIL_BACKEND: "memory",
      ALLOW_NON_DELIVERING_BACKEND: "true",
      RESEND_API_KEY: "",
      EMAIL_HOST_USER: "",
      NOTIFICATION_RECIPIENTS: "equipe@engendrar.ind.br",
      WHATSAPP_NUMBER: "5531999999999",
      IP_HASH_SALT: "e2e-salt",
      CSP_MODE: "report_only",
    },
    url: `http://localhost:${port}/health/`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
  reporter: [["list"]],
});
