/**
 * Route registration with the method and CSRF rules the Django views had.
 *
 * Every registered route (except the ones marked `csrfExempt`) checks CSRF on
 * unsafe methods first, like the CSRF middleware, then answers 405 with
 * `Allow` for a method the view does not take.
 */
import type { NextFunction, Request, RequestHandler, Response, Router } from "express";
import type { Config } from "../config.js";
import { csrfProtect } from "../csrf.js";
import { methodNotAllowed } from "../http.js";

export interface EndpointOptions {
  methods?: readonly string[];
  csrfExempt?: boolean;
}

/** Registers `handler` for every method on `path`, guarded by CSRF and the allowed methods. */
export function endpoint(
  router: Router,
  config: Config,
  path: string,
  options: EndpointOptions,
  handler: RequestHandler,
): void {
  const guards: RequestHandler[] = [];
  if (!options.csrfExempt) guards.push(csrfProtect(config));
  if (options.methods) {
    const allowed = options.methods;
    guards.push((req: Request, res: Response, next: NextFunction) => {
      if (allowed.includes(req.method)) return next();
      methodNotAllowed(res, allowed);
    });
  }
  router.all(path, ...guards, handler);
}

/** Rate-limit answer: 429 with `Retry-After`. */
export function tooManyRequests(res: Response, retryAfter: number): void {
  res.status(429).set("Retry-After", String(retryAfter));
  res.setHeader("Content-Type", "application/json");
  res.send(
    Buffer.from(JSON.stringify({ error: "Muitas tentativas. Tente novamente mais tarde." })),
  );
}
