/**
 * SPA shell routes with per-route SEO, the 404 shell, `/contato`, sitemap,
 * robots.txt and the health check.
 */
import type { Request, Response, Router } from "express";
import type { AppContext } from "../context.js";
import { NEVER_CACHE, sendJson } from "../http.js";
import { robotsTxt, sitemapXml } from "../seo.js";
import { endpoint } from "./endpoint.js";
import { SLUG_RE } from "./projects.js";

/** Sends the SPA shell of a route with the given status. */
export function sendShell(
  ctx: AppContext,
  req: Request,
  res: Response,
  route: string,
  status = 200,
  slug?: string,
): void {
  void req;
  res
    .status(status)
    .type("text/html; charset=utf-8")
    .send(ctx.renderShell({ route, slug, nonce: String(res.locals.cspNonce ?? "") }));
}

/** Sends the 404 shell (HTTP 404, `noindex`). */
export function sendNotFound(ctx: AppContext, req: Request, res: Response): void {
  sendShell(ctx, req, res, "/404", 404);
}

/** Registers the page routes. */
export function pageRoutes(router: Router, ctx: AppContext): void {
  const { config } = ctx;

  endpoint(router, config, "/health/", {}, (_req, res) => {
    res.set("Cache-Control", NEVER_CACHE).set("Expires", new Date().toUTCString());
    sendJson(res, 200, { status: "ok" });
  });

  endpoint(router, config, "/sitemap.xml", {}, (_req, res) => {
    const slugs = ctx.catalog.projects.map((project) => project.slug);
    res.setHeader("Content-Type", "application/xml");
    res.send(Buffer.from(sitemapXml(config.siteUrl, slugs), "utf8"));
  });

  endpoint(router, config, "/robots.txt", {}, (_req, res) => {
    res.type("text/plain; charset=utf-8").send(robotsTxt(config.siteUrl));
  });

  for (const route of ["/", "/projetos", "/seja-cliente", "/politica-de-privacidade"]) {
    endpoint(router, config, route, {}, (req, res) => sendShell(ctx, req, res, route));
  }

  endpoint(router, config, "/projetos/:slug", {}, (req, res) => {
    const slug = String(req.params.slug);
    if (!SLUG_RE.test(slug) || !ctx.catalog.find(slug)) return sendNotFound(ctx, req, res);
    sendShell(ctx, req, res, "/projetos/{slug}", 200, slug);
  });

  endpoint(router, config, "/contato", {}, (_req, res) => {
    res.status(301).set("Location", "/seja-cliente");
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end();
  });
}
