import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vitest/config";

// ADMIN_URL mirrors the Django setting (PRD section 12.3); strip the trailing
// slash because Vite proxy keys are path prefixes.
const adminUrl = (process.env.ADMIN_URL ?? "engendrar-admin/").replace(/\/+$/, "");

const djangoOrigin = process.env.DJANGO_DEV_ORIGIN ?? "http://localhost:8000";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      "/api": djangoOrigin,
      "/static": djangoOrigin,
      "/media": djangoOrigin,
      [adminUrl]: djangoOrigin,
    },
  },
  build: {
    // Django reads .vite/manifest.json to emit <script>/<link> tags (pages/templatetags/vite.py).
    manifest: true,
    sourcemap: false,
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/tests/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    css: false,
  },
});
