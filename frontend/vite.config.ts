import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, type Plugin } from "vitest/config";

const serverOrigin = process.env.SERVER_DEV_ORIGIN ?? "http://localhost:3000";

const HERO_BLOCK = /<script id="hero-images"[^>]*>[\s\S]*?<\/script>/;

/**
 * Dev only: the hero photo data (D-17) lives in the Node server's shell, which
 * Vite's own `index.html` does not have. When the app is opened straight from
 * the Vite server (for instance with `--host`, from another device), this
 * copies the block from the shell so the hero shows its photo. Without the
 * server running the page simply keeps the dark hero.
 */
function heroDataFromServer(): Plugin {
  return {
    name: "hero-data-from-server",
    apply: "serve",
    async transformIndexHtml(html) {
      try {
        const shell = await (await fetch(`${serverOrigin}/`)).text();
        const block = HERO_BLOCK.exec(shell)?.[0];
        return block ? html.replace("</body>", `${block}</body>`) : html;
      } catch {
        return html;
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), heroDataFromServer()],
  server: {
    port: 5173,
    proxy: {
      "/api": serverOrigin,
      "/static": serverOrigin,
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
