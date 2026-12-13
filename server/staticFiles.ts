/**
 * Static files under `/static/`, with the same public paths the Django app had.
 *
 * - `/static/assets/*`, `/static/draco/*`, `/static/email/*` and
 *   `/static/favicon.png` come from the Vite build (`frontend/dist/`); only
 *   these entries of the build are exposed (not `index.html` nor `.vite/`).
 * - `/static/projects/*` and `/static/pages/hero/*` come from the catalog and
 *   hero folders. Their public URLs carry a content hash in the file name
 *   (`cover.0123456789ab.webp`), the scheme of WhiteNoise's manifest storage,
 *   so they can be cached as immutable; the plain name keeps working.
 *
 * Only files found when the index is built are served: a request never maps
 * to an arbitrary path, so `BACKUP/`, `.env`, `server/` or `node_modules`
 * cannot be reached. `send` answers `Range` requests and sets the MIME type
 * (`model/gltf-binary` for `.glb`).
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import express from "express";

export const IMMUTABLE = "public, max-age=31536000, immutable";
export const SHORT_CACHE = "public, max-age=60";

interface Entry {
  file: string;
  immutable: boolean;
}

/** Lists every regular file under `dir`, skipping dotfiles, as POSIX relative paths. */
function walk(dir: string, prefix = ""): string[] {
  let names: string[];
  try {
    names = readdirSync(dir);
  } catch {
    return [];
  }
  return names
    .filter((name) => !name.startsWith("."))
    .sort()
    .flatMap((name) => {
      const absolute = path.join(dir, name);
      const relative = prefix ? `${prefix}/${name}` : name;
      return statSync(absolute).isDirectory() ? walk(absolute, relative) : [relative];
    });
}

/** Inserts the 12-character MD5 of the content before the extension. */
export function hashedName(relative: string, content: Buffer): string {
  const digest = createHash("md5").update(content).digest("hex").slice(0, 12);
  const ext = path.posix.extname(relative);
  const stem = ext ? relative.slice(0, -ext.length) : relative;
  return `${stem}.${digest}${ext}`;
}

/** Hashed index of the catalog and hero files, built once at startup. */
export class StaticIndex {
  private readonly entries = new Map<string, Entry>();
  private readonly hashed = new Map<string, string>();

  /**
   * Indexes every file of `dir` under the public `mount` (e.g. `projects`).
   *
   * @returns The index itself, for chaining.
   */
  addHashedDirectory(mount: string, dir: string): this {
    for (const relative of walk(dir)) {
      const file = path.join(dir, ...relative.split("/"));
      const plain = `${mount}/${relative}`;
      const versioned = `${mount}/${hashedName(relative, readFileSync(file))}`;
      this.entries.set(plain, { file, immutable: false });
      this.entries.set(versioned, { file, immutable: true });
      this.hashed.set(plain, versioned);
    }
    return this;
  }

  /** Public URL of an indexed file: hashed when known, plain otherwise. */
  url(name: string): string {
    return `/static/${this.hashed.get(name) ?? name}`;
  }

  /** Tells whether the index knows a file (by plain name). */
  has(name: string): boolean {
    return this.hashed.has(name);
  }

  /** Express handler that serves the indexed files under `/static/`. */
  handler(): RequestHandler {
    return (req: Request, res: Response, next: NextFunction) => {
      if (req.method !== "GET" && req.method !== "HEAD") return next();
      let name: string;
      try {
        name = decodeURIComponent(req.path.replace(/^\/+/, ""));
      } catch {
        return next();
      }
      const entry = this.entries.get(name);
      if (!entry) return next();
      res.sendFile(
        entry.file,
        {
          dotfiles: "deny",
          headers: { "Cache-Control": entry.immutable ? IMMUTABLE : SHORT_CACHE },
        },
        (error) => {
          if (error && !res.headersSent) next();
        },
      );
    };
  }
}

/** Serves one folder of the Vite build; hashed Vite assets are immutable. */
function distFolder(dir: string, immutable: boolean): RequestHandler {
  return express.static(dir, {
    dotfiles: "ignore",
    index: false,
    redirect: false,
    fallthrough: true,
    setHeaders: (res) => res.setHeader("Cache-Control", immutable ? IMMUTABLE : SHORT_CACHE),
  });
}

/** Mounts every `/static/` source on a router. */
export function staticRouter(index: StaticIndex, frontendDist: string): express.Router {
  const router = express.Router({ caseSensitive: true, strict: true });
  router.use("/assets", distFolder(path.join(frontendDist, "assets"), true));
  router.use("/draco", distFolder(path.join(frontendDist, "draco"), false));
  router.use("/email", distFolder(path.join(frontendDist, "email"), false));
  router.get("/favicon.png", (_req, res, next) => {
    res.sendFile(
      path.join(frontendDist, "favicon.png"),
      { headers: { "Cache-Control": SHORT_CACHE } },
      (error) => {
        if (error && !res.headersSent) next();
      },
    );
  });
  router.use(index.handler());
  return router;
}
