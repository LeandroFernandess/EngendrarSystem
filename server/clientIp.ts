/**
 * Client IP identification behind a reverse proxy (D-07).
 *
 * The client IP is the **last** value of `X-Forwarded-For`, the one appended
 * by the proxy in front of the app; without a proxy that appends it, the
 * header is client-controlled and the socket address is the real one. The IP
 * is never stored: its salted SHA-256 hash is only the rate-limit key.
 */
import { createHash } from "node:crypto";
import { isIP } from "node:net";
import type { Request } from "express";

/** Returns the canonical form of an IP, or null when `value` is not one. */
export function normalizeIp(value: string): string | null {
  let candidate = value.trim();
  if (candidate.startsWith("::ffff:") && isIP(candidate.slice(7)) === 4) {
    candidate = candidate.slice(7);
  }
  const version = isIP(candidate);
  if (version === 4) return candidate;
  if (version === 6) {
    try {
      return new URL(`http://[${candidate}]/`).hostname.slice(1, -1);
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Returns the client IP: the last valid `X-Forwarded-For` value, else the
 * socket address. A malformed value falls back to the socket address instead
 * of becoming a new rate-limit bucket for every spoofed string.
 */
export function getClientIp(req: Request): string {
  const header = req.headers["x-forwarded-for"];
  const forwarded = Array.isArray(header) ? header.join(",") : header;
  if (forwarded) {
    const candidate = normalizeIp(forwarded.split(",").at(-1) ?? "");
    if (candidate !== null) return candidate;
  }
  const remote = req.socket.remoteAddress ?? "";
  return normalizeIp(remote) ?? remote;
}

/** Hashes `ip + salt` with SHA-256 (the IP itself is never kept). */
export function hashIp(ip: string, salt: string): string {
  return createHash("sha256")
    .update(ip + salt, "utf8")
    .digest("hex");
}
