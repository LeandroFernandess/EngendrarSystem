import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Finds the repository root: the first ancestor that holds the project catalog.
 *
 * The same code runs from `server/` (tsx, tests) and from `dist/server/`
 * (the Hostinger build), so the root cannot be a fixed number of levels up.
 */
function findRoot(start: string): string {
  let current = start;
  for (;;) {
    if (existsSync(path.join(current, "projects", "catalog.json"))) return current;
    const parent = path.dirname(current);
    if (parent === current) {
      throw new Error("Project root not found (projects/catalog.json is missing).");
    }
    current = parent;
  }
}

export const ROOT = findRoot(path.dirname(fileURLToPath(import.meta.url)));

export const PATHS = {
  catalog: path.join(ROOT, "projects", "catalog.json"),
  projectsStatic: path.join(ROOT, "projects", "static", "projects"),
  heroStatic: path.join(ROOT, "pages", "static", "pages", "hero"),
  frontendDist: path.join(ROOT, "frontend", "dist"),
  privacyPolicy: path.join(ROOT, "docs", "politica-de-privacidade.md"),
  spaView: path.join(ROOT, "server", "views", "spa.ejs"),
  emailCss: path.join(ROOT, "server", "emails", "css"),
  envFile: path.join(ROOT, ".env"),
};
