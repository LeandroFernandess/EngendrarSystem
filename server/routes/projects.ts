/**
 * Read-only JSON API of the portfolio projects.
 */
import type { Router } from "express";
import type { AppContext } from "../context.js";
import { sendJson } from "../http.js";
import { endpoint } from "./endpoint.js";

export const SLUG_RE = /^[-a-zA-Z0-9_]+$/;

/** Registers the project routes. */
export function projectRoutes(router: Router, ctx: AppContext): void {
  const { config, catalog } = ctx;

  endpoint(router, config, "/api/projects/", { methods: ["GET"] }, (_req, res) => {
    const data = catalog.projects.map((project) => ({
      slug: project.slug,
      title: project.title,
      summary: project.summary,
      cover: catalog.image(project.cover),
      model_url: catalog.modelUrl(project),
    }));
    res.set("Cache-Control", "public, max-age=300");
    sendJson(res, 200, data);
  });

  endpoint(router, config, "/api/projects/:slug/", { methods: ["GET"] }, (req, res, next) => {
    const slug = String(req.params.slug);
    if (!SLUG_RE.test(slug)) return next();
    const project = catalog.find(slug);
    if (!project) return sendJson(res, 404, { error: "Projeto não encontrado." });
    res.set("Cache-Control", "public, max-age=300");
    sendJson(res, 200, {
      slug: project.slug,
      title: project.title,
      summary: project.summary,
      technical: project.technical,
      solves: project.solves,
      description: project.description,
      cover: catalog.image(project.cover),
      model_url: catalog.modelUrl(project),
      images: project.images.map((image) => catalog.image(image)),
    });
  });
}
