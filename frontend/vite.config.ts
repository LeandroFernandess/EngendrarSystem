import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, type Plugin } from "vitest/config";

const adminUrl = (process.env.ADMIN_URL ?? "engendrar-admin/").replace(
  /\/+$/,
  "",
);

const djangoOrigin = process.env.DJANGO_DEV_ORIGIN ?? "http://localhost:8000";

const HERO_BLOCK = /<script id="hero-images"[^>]*>[\s\S]*?<\/script>/;

/**
 * Dev only: the hero photo data (D-17) lives in the Django shell, which Vite's
 * own `index.html` does not have. When the app is opened straight from the
 * Vite server (for instance with `--host`, from another device), this copies
 * the block from the shell so the hero shows its photo. Without Django running
 * the page simply keeps the dark hero.
 */
function heroDataFromDjango(): Plugin {
  return {
    name: "hero-data-from-django",
    apply: "serve",
    async transformIndexHtml(html) {
      try {
        const shell = await (await fetch(`${djangoOrigin}/`)).text();
        const block = HERO_BLOCK.exec(shell)?.[0];
        return block ? html.replace("</body>", `${block}</body>`) : html;
      } catch {
        return html;
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), heroDataFromDjango()],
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
