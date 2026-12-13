/**
 * CSRF protection without sessions.
 *
 * `GET /api/csrf/` sets the `csrftoken` cookie, readable by the SPA, which
 * echoes it in `X-CSRFToken` on every write. The token is signed with
 * `CSRF_SECRET` (HMAC-SHA256), so a cookie planted by another site or
 * subdomain is rejected, and the header must equal the cookie
 * (double submit). Like Django's `CsrfViewMiddleware`, an `Origin` header
 * must be this site's (or a `CSRF_TRUSTED_ORIGINS` entry), and an HTTPS
 * request without `Origin` needs a same-site HTTPS `Referer`.
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { Config } from "./config.js";
import { jsonError } from "./http.js";
import { isSecure, requestHost } from "./security.js";

export const CSRF_COOKIE = "csrftoken";
const CSRF_HEADER = "x-csrftoken";
const COOKIE_MAX_AGE_SECONDS = 31_449_600;
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS", "TRACE"]);
export const CSRF_FAILED_MESSAGE = "Sessão de envio expirada. Recarregue a página e tente de novo.";

/** Signs a random value: `<value>.<hmac>`. */
function sign(value: string, secret: string): string {
  const mac = createHmac("sha256", secret).update(value).digest("base64url");
  return `${value}.${mac}`;
}

/** Creates a new signed token. */
export function createToken(secret: string): string {
  return sign(randomBytes(24).toString("base64url"), secret);
}

/** Tells whether a token carries a valid signature. */
export function tokenValid(token: string | undefined, secret: string): boolean {
  if (!token || !/^[A-Za-z0-9_-]{32}\.[A-Za-z0-9_-]{43}$/.test(token)) return false;
  const expected = Buffer.from(sign(token.split(".")[0]!, secret));
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** Reads one cookie from the `Cookie` header. */
export function readCookie(req: Request, name: string): string | undefined {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    if (part.slice(0, index).trim() === name) {
      try {
        return decodeURIComponent(part.slice(index + 1).trim());
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

/** Sets (or refreshes) the CSRF cookie and returns the token. */
export function issueCsrfCookie(req: Request, res: Response, config: Config): string {
  const current = readCookie(req, CSRF_COOKIE);
  const token = tokenValid(current, config.csrfSecret) ? current! : createToken(config.csrfSecret);
  res.cookie(CSRF_COOKIE, token, {
    maxAge: COOKIE_MAX_AGE_SECONDS * 1000,
    path: "/",
    sameSite: "lax",
    secure: config.csrfCookieSecure,
    httpOnly: false,
    encode: (value) => value,
  });
  return token;
}

/** Tells whether the `Origin` is this site or a trusted origin. */
function originAllowed(origin: string, req: Request, config: Config): boolean {
  const scheme = isSecure(req, config) ? "https" : "http";
  if (origin === `${scheme}://${requestHost(req)}`) return true;
  return config.csrfTrustedOrigins.includes(origin);
}

/** Tells whether an HTTPS `Referer` points to this host or a trusted origin. */
function refererAllowed(referer: string | undefined, req: Request, config: Config): boolean {
  if (!referer) return false;
  let url: URL;
  try {
    url = new URL(referer);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  if (url.host.toLowerCase() === requestHost(req)) return true;
  return config.csrfTrustedOrigins.some((origin) => {
    try {
      return new URL(origin).host === url.host;
    } catch {
      return false;
    }
  });
}

/** Explains why a write is refused, or returns null when it may proceed. */
export function csrfFailure(req: Request, config: Config): string | null {
  if (SAFE_METHODS.has(req.method)) return null;
  const origin = req.headers.origin;
  if (origin !== undefined) {
    if (!originAllowed(origin, req, config)) return "origin";
  } else if (isSecure(req, config) && !refererAllowed(req.headers.referer, req, config)) {
    return "referer";
  }
  const cookie = readCookie(req, CSRF_COOKIE);
  if (!tokenValid(cookie, config.csrfSecret)) return "cookie";
  const header = req.headers[CSRF_HEADER];
  const token = Array.isArray(header) ? header[0] : header;
  if (!token) return "token";
  const given = Buffer.from(token);
  const expected = Buffer.from(cookie!);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return "token";
  return null;
}

/** Middleware that answers 403 to a write without a valid CSRF token. */
export function csrfProtect(config: Config): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    if (csrfFailure(req, config) === null) return next();
    jsonError(res, 403, CSRF_FAILED_MESSAGE);
  };
}
