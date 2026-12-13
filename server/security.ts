/**
 * Host validation, HTTPS redirect and security headers on every response.
 *
 * Port of Django's `SecurityMiddleware`, `ContentSecurityPolicyMiddleware`,
 * `XFrameOptionsMiddleware`, the host check (`ALLOWED_HOSTS`) and the project
 * `PermissionsPolicyMiddleware` (D-10, D-18).
 */
import { randomBytes } from "node:crypto";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { Config } from "./config.js";

export const PERMISSIONS_POLICY =
  "accelerometer=(), camera=(), gyroscope=(), magnetometer=(), " +
  "microphone=(), payment=(), usb=(), xr-spatial-tracking=(), " +
  "geolocation=(), fullscreen=(), clipboard-read=(), clipboard-write=()";

const HEALTH_PATH = "/health/";
const DEV_HOSTS = [".localhost", "127.0.0.1", "[::1]"];

/**
 * Builds the Content-Security-Policy directives.
 *
 * Production is strict: same origin only, no inline script or style. With the
 * Vite dev server it also allows the dev origin and its websocket, plus the
 * per-request nonce that signs the React Refresh preamble and the `<style>`
 * tags Vite injects. `'unsafe-inline'` is never added.
 */
export function cspDirectives(viteDevOrigin: string | null, nonce: string): string[][] {
  const policy: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'wasm-unsafe-eval'"],
    "style-src": ["'self'"],
    "img-src": ["'self'", "data:", "blob:"],
    "connect-src": ["'self'", "blob:"],
    "worker-src": ["'self'", "blob:"],
    "font-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  if (viteDevOrigin) {
    const origin = viteDevOrigin.replace(/\/+$/, "");
    const socket = origin.replace(/^http/, "ws");
    policy["script-src"]!.push(origin, `'nonce-${nonce}'`);
    policy["style-src"]!.push(origin, `'nonce-${nonce}'`);
    policy["img-src"]!.push(origin);
    policy["font-src"]!.push(origin);
    policy["connect-src"]!.push(origin, socket);
  }
  return Object.entries(policy).map(([name, sources]) => [name, ...sources]);
}

/** Serializes the policy for the header; `enforce` adds `upgrade-insecure-requests`. */
export function cspHeader(directives: string[][], enforce: boolean): string {
  const parts = directives.map((directive) => directive.join(" "));
  if (enforce) parts.push("upgrade-insecure-requests");
  return parts.join("; ");
}

/** Tells whether the request arrived over HTTPS (directly or through a trusted proxy). */
export function isSecure(req: Request, config: Config): boolean {
  if ((req.socket as { encrypted?: boolean }).encrypted) return true;
  if (!config.useProxySslHeader) return false;
  const proto = req.headers["x-forwarded-proto"];
  return (Array.isArray(proto) ? proto[0] : proto)?.split(",")[0]?.trim() === "https";
}

/** The `Host` header, as the request sent it (port included). */
export function requestHost(req: Request): string {
  return (req.headers.host ?? "").trim().toLowerCase();
}

/** Matches a host against Django-style patterns (`example.com`, `.example.com`, `*`). */
export function hostAllowed(host: string, patterns: readonly string[]): boolean {
  const domain = host.replace(/:\d+$/, "").replace(/\.$/, "");
  if (!domain) return false;
  return patterns.some((raw) => {
    const pattern = raw.toLowerCase();
    if (pattern === "*") return true;
    if (pattern.startsWith(".")) return domain === pattern.slice(1) || domain.endsWith(pattern);
    return domain === pattern;
  });
}

/**
 * Rejects hosts outside `ALLOWED_HOSTS` with 400 (Django's `DisallowedHost`).
 *
 * Outside production an empty list allows the local hosts, as Django did with
 * `DEBUG`. The health check is exempt so the platform can probe it.
 */
export function hostGuard(config: Config): RequestHandler {
  const patterns =
    config.allowedHosts.length > 0 || config.production ? config.allowedHosts : DEV_HOSTS;
  const localhost = (host: string) => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.path === HEALTH_PATH) return next();
    const host = requestHost(req);
    if (hostAllowed(host, patterns) || (patterns === DEV_HOSTS && localhost(host))) return next();
    res.status(400).type("text/html; charset=utf-8").send("<h1>Bad Request (400)</h1>");
  };
}

/** Redirects plain HTTP to HTTPS when `SECURE_SSL_REDIRECT` is on (health exempt). */
export function httpsRedirect(config: Config): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!config.secureSslRedirect || req.path === HEALTH_PATH || isSecure(req, config)) {
      return next();
    }
    res.redirect(301, `https://${requestHost(req)}${req.originalUrl}`);
  };
}

/**
 * Adds the security headers and the CSP, and creates the request's CSP nonce
 * (`res.locals.cspNonce`), which the shell puts on its inline JSON-LD.
 */
export function securityHeaders(config: Config): RequestHandler {
  const devOrigin = config.viteDevMode ? config.viteDevServerUrl : null;
  return (req: Request, res: Response, next: NextFunction) => {
    const nonce = randomBytes(16).toString("base64url");
    res.locals.cspNonce = nonce;
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Permissions-Policy", PERMISSIONS_POLICY);
    if (config.hstsSeconds > 0 && isSecure(req, config)) {
      let hsts = `max-age=${config.hstsSeconds}`;
      if (config.hstsIncludeSubdomains) hsts += "; includeSubDomains";
      if (config.hstsPreload) hsts += "; preload";
      res.setHeader("Strict-Transport-Security", hsts);
    }
    if (config.cspMode !== "off") {
      const directives = cspDirectives(devOrigin, nonce);
      const enforce = config.cspMode === "enforce";
      res.setHeader(
        enforce ? "Content-Security-Policy" : "Content-Security-Policy-Report-Only",
        cspHeader(directives, enforce),
      );
    }
    next();
  };
}
