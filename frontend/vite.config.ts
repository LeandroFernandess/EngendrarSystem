import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vitest/config";

const adminUrl = (process.env.ADMIN_URL ?? "engendrar-admin/").replace(
  /\/+$/,
  "",
);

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
