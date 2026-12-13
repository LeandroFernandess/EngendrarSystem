/**
 * Static catalog of the published portfolio projects.
 *
 * The site has no database: `projects/catalog.json` lists the projects in
 * display order and the files live in `projects/static/projects/<slug>/`. To
 * add or change a project, edit the JSON and the files, then restart the
 * server (the catalog and the file hashes are read once at startup).
 */
import { readFileSync } from "node:fs";
import type { StaticIndex } from "./staticFiles.js";

export interface CatalogImage {
  file: string;
  width: number;
  height: number;
  alt: string;
}

export interface CatalogProject {
  slug: string;
  title: string;
  summary: string;
  technical: string;
  solves: string;
  description: string;
  cover: CatalogImage;
  model: string | null;
  images: CatalogImage[];
}

export interface ImagePayload {
  url: string;
  width: number;
  height: number;
  alt: string;
}

/** The catalog, read once, with the public URLs of its files. */
export class Catalog {
  readonly projects: readonly CatalogProject[];

  constructor(
    catalogPath: string,
    private readonly files: StaticIndex,
  ) {
    this.projects = JSON.parse(readFileSync(catalogPath, "utf8")) as CatalogProject[];
  }

  /** Returns the project with this slug, or undefined. */
  find(slug: string): CatalogProject | undefined {
    return this.projects.find((project) => project.slug === slug);
  }

  /** Public URL of a catalog file (with its content hash). */
  assetUrl(file: string): string {
    return this.files.url(`projects/${file}`);
  }

  /** Serializes a catalog image for the API: URL, size and alt text. */
  image(image: CatalogImage): ImagePayload {
    return {
      url: this.assetUrl(image.file),
      width: image.width,
      height: image.height,
      alt: image.alt,
    };
  }

  /** Public URL of the project's `.glb` model, or null without one. */
  modelUrl(project: CatalogProject): string | null {
    return project.model ? this.assetUrl(project.model) : null;
  }
}
