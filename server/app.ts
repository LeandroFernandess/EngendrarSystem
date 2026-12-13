/**
 * The Express application: middleware, routes, static files and the 404.
 *
 * Order: host check and HTTPS redirect, then compression and the security
 * headers, then `/static/`, the API and the shell routes. Request bodies are
 * read by the write routes themselves (`parseJsonBody`), which enforce the
 * 16 KiB budget before and while reading.
 */
import compression from "compression";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import { createContext } from "./context.js";
import type { AppContext, AppDeps } from "./context.js";
import { contactRoutes } from "./routes/contact.js";
import { leadRoutes } from "./routes/leads.js";
import { pageRoutes, sendNotFound } from "./routes/pages.js";
import { projectRoutes } from "./routes/projects.js";
import { hostGuard, httpsRedirect, securityHeaders } from "./security.js";
import { staticRouter } from "./staticFiles.js";

const SLASH_ROUTES = [
  /^\/health\/$/,
  /^\/api\/csrf\/$/,
  /^\/api\/services\/$/,
  /^\/api\/localidades\/ufs\/$/,
  /^\/api\/localidades\/ufs\/[^/]+\/municipios\/$/,
  /^\/api\/contact\/$/,
  /^\/api\/whatsapp\/$/,
  /^\/api\/leads\/$/,
  /^\/api\/privacy-policy\/$/,
  /^\/api\/projects\/$/,
  /^\/api\/projects\/[-a-zA-Z0-9_]+\/$/,
];

export interface App {
  app: express.Express;
  ctx: AppContext;
}

/** Builds the application and its context. */
export function createApp(deps: AppDeps): App {
  const ctx = createContext(deps);
  const { config } = ctx;
  const app = express();
  app.disable("x-powered-by");
  app.set("etag", false);
  app.set("strict routing", true);
  app.set("case sensitive routing", true);
  app.set("query parser", "simple");

  app.use(hostGuard(config));
  app.use(httpsRedirect(config));
  app.use(
    compression({
      filter: (req, res) => !req.headers.range && compression.filter(req, res),
    }),
  );
  app.use(securityHeaders(config));

  app.use("/static", staticRouter(ctx.files, ctx.paths.frontendDist));

  const router = express.Router({ caseSensitive: true, strict: true });
  pageRoutes(router, ctx);
  contactRoutes(router, ctx);
  leadRoutes(router, ctx);
  projectRoutes(router, ctx);
  app.use(router);

  app.use((req: Request, res: Response) => {
    if (!req.path.endsWith("/") && SLASH_ROUTES.some((route) => route.test(`${req.path}/`))) {
      const query = req.originalUrl.slice(req.path.length);
      res.status(301).set("Location", `${req.path}/${query}`);
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      return res.end();
    }
    sendNotFound(ctx, req, res);
  });

  app.use((error: unknown, _req: Request, res: Response, next: NextFunction) => {
    const name = error instanceof Error ? error.constructor.name : typeof error;
    ctx.logger.error(`Unhandled error: ${name}`);
    if (res.headersSent) return next(error);
    res.status(500).type("text/html; charset=utf-8").send("<h1>Server Error (500)</h1>");
  });

  return { app, ctx };
}
