/**
 * Runtime configuration from environment variables, validated at startup.
 *
 * Defaults are safe for local development; with `NODE_ENV=production` the
 * server refuses to start when a required variable is missing (fail-fast),
 * as the Django settings did. The site has no database: projects and services
 * come from static catalogs and the forms only send e-mail.
 */
import { parseRateLimitSpec } from "./rateLimit.js";

export type EmailBackend = "smtp" | "console" | "dummy" | "memory";
export type CspMode = "report_only" | "enforce" | "off";

export interface EmailConfig {
  backend: EmailBackend;
  host: string;
  port: number;
  user: string;
  password: string;
  useTls: boolean;
  timeoutSeconds: number;
  usesResend: boolean;
  defaultFrom: string;
  notificationRecipients: string[];
  allowNonDelivering: boolean;
}

export interface Config {
  production: boolean;
  port: number;
  siteUrl: string;
  allowedHosts: string[];
  csrfTrustedOrigins: string[];
  csrfSecret: string;
  csrfCookieSecure: boolean;
  timeZone: string;
  email: EmailConfig;
  whatsappNumber: string;
  ipHashSalt: string;
  rateLimitLeads: string;
  rateLimitContact: string;
  privacyPolicyVersion: string;
  viteDevMode: boolean;
  viteDevServerUrl: string;
  secureSslRedirect: boolean;
  hstsSeconds: number;
  hstsIncludeSubdomains: boolean;
  hstsPreload: boolean;
  useProxySslHeader: boolean;
  cspMode: CspMode;
}

/** A configuration that cannot run; the message never carries a secret value. */
export class ConfigError extends Error {
  override name = "ConfigError";
}

export const RESEND_SMTP_HOST = "smtp.resend.com";
export const RESEND_SMTP_PORT = 587;
export const RESEND_SMTP_USER = "resend";
const DEV_CSRF_SECRET = "dev-insecure-csrf-secret-change-me";
const MIN_SECRET_LENGTH = 32;
const TRUE_VALUES = new Set(["true", "on", "ok", "y", "yes", "1"]);

type Env = Record<string, string | undefined>;

/** Reads a trimmed string variable, with a default for a missing or blank one. */
function str(env: Env, name: string, fallback = ""): string {
  const value = env[name];
  return value === undefined ? fallback : value.trim();
}

/** Reads a boolean the way django-environ did (`true`, `1`, `yes`, `on`...). */
function bool(env: Env, name: string, fallback: boolean): boolean {
  const value = env[name];
  if (value === undefined || value.trim() === "") return fallback;
  return TRUE_VALUES.has(value.trim().toLowerCase());
}

/** Reads an integer, failing on a value that is not one. */
function int(env: Env, name: string, fallback: number): number {
  const value = env[name];
  if (value === undefined || value.trim() === "") return fallback;
  if (!/^-?\d+$/.test(value.trim())) {
    throw new ConfigError(`Invalid integer in ${name}.`);
  }
  return Number(value.trim());
}

/** Reads a comma-separated list, without blank items. */
function list(env: Env, name: string): string[] {
  return str(env, name)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * Normalizes `EMAIL_BACKEND`: `smtp`, `console`, `dummy` or `memory`.
 *
 * The Django dotted paths (`django.core.mail.backends.smtp.EmailBackend`) keep
 * working, so an `.env` written for the old stack still means the same thing.
 */
export function parseEmailBackend(value: string): EmailBackend {
  const raw = value.trim() || "smtp";
  const name = raw.includes(".") ? (raw.split(".").at(-2) ?? "") : raw;
  const normalized = name.toLowerCase() === "locmem" ? "memory" : name.toLowerCase();
  if (
    normalized === "smtp" ||
    normalized === "console" ||
    normalized === "dummy" ||
    normalized === "memory"
  ) {
    return normalized;
  }
  throw new ConfigError(`Invalid EMAIL_BACKEND: use smtp, console, dummy or memory.`);
}

/**
 * Lists the required variables that are missing in production.
 *
 * Mirrors the Django `validate_production_settings`, with `CSRF_SECRET` in the
 * place of `SECRET_KEY` and `PORT`, which the Hostinger provides.
 */
export function missingProductionVariables(env: Env): string[] {
  const missing: string[] = [];
  const csrfSecret = str(env, "CSRF_SECRET");
  if (csrfSecret.length < MIN_SECRET_LENGTH) missing.push("CSRF_SECRET");
  const hosts = list(env, "ALLOWED_HOSTS");
  if (hosts.length === 0 || hosts.includes("*")) missing.push("ALLOWED_HOSTS");
  if (!str(env, "SITE_URL").startsWith("https://")) missing.push("SITE_URL");
  if (!str(env, "IP_HASH_SALT")) missing.push("IP_HASH_SALT");
  if (!str(env, "WHATSAPP_NUMBER")) missing.push("WHATSAPP_NUMBER");
  const hasRecipient = list(env, "NOTIFICATION_RECIPIENTS").some((item) => item.includes("@"));
  if (!hasRecipient && !str(env, "EMAIL_HOST_USER").includes("@")) {
    missing.push("NOTIFICATION_RECIPIENTS");
  }
  const backend = parseEmailBackend(str(env, "EMAIL_BACKEND"));
  if (backend === "smtp" && !str(env, "RESEND_API_KEY") && !str(env, "EMAIL_HOST")) {
    missing.push("RESEND_API_KEY");
  }
  if (!str(env, "PORT")) missing.push("PORT");
  return missing;
}

/**
 * Builds the configuration from an environment.
 *
 * @throws ConfigError - In production with missing variables, or with an
 *   invalid `CSP_MODE`, `EMAIL_BACKEND` or rate-limit spec.
 */
export function loadConfig(env: Env = process.env): Config {
  const production = env.NODE_ENV === "production";
  const testing = env.NODE_ENV === "test";
  if (production) {
    const missing = missingProductionVariables(env);
    if (missing.length > 0) {
      throw new ConfigError(
        `Missing required environment variables in production: ${missing.join(", ")}`,
      );
    }
  }

  const cspMode = str(env, "CSP_MODE", "report_only") || "report_only";
  if (cspMode !== "report_only" && cspMode !== "enforce" && cspMode !== "off") {
    throw new ConfigError(`Invalid CSP_MODE '${cspMode}': use report_only, enforce or off.`);
  }

  const resendApiKey = str(env, "RESEND_API_KEY");
  const usesResend = resendApiKey !== "";
  const email: EmailConfig = {
    backend: parseEmailBackend(str(env, "EMAIL_BACKEND")),
    host: usesResend ? RESEND_SMTP_HOST : str(env, "EMAIL_HOST"),
    port: usesResend ? RESEND_SMTP_PORT : int(env, "EMAIL_PORT", 587),
    user: usesResend ? RESEND_SMTP_USER : str(env, "EMAIL_HOST_USER"),
    password: usesResend ? resendApiKey : str(env, "EMAIL_HOST_PASSWORD"),
    useTls: usesResend ? true : bool(env, "EMAIL_USE_TLS", true),
    timeoutSeconds: int(env, "EMAIL_TIMEOUT", 10),
    usesResend,
    defaultFrom: str(
      env,
      "DEFAULT_FROM_EMAIL",
      "Engendrar Soluções Mecânicas <contato.engendrar@gmail.com>",
    ),
    notificationRecipients: list(env, "NOTIFICATION_RECIPIENTS"),
    allowNonDelivering: bool(env, "ALLOW_NON_DELIVERING_BACKEND", !production || testing),
  };

  const rateLimitLeads = str(env, "RATE_LIMIT_LEADS", "5/h,20/d") || "5/h,20/d";
  const rateLimitContact = str(env, "RATE_LIMIT_CONTACT", "5/h") || "5/h";
  parseRateLimitSpec(rateLimitLeads);
  parseRateLimitSpec(rateLimitContact);

  return {
    production,
    port: int(env, "PORT", 3000),
    siteUrl: (str(env, "SITE_URL") || "http://localhost:3000").replace(/\/+$/, ""),
    allowedHosts: list(env, "ALLOWED_HOSTS"),
    csrfTrustedOrigins: list(env, "CSRF_TRUSTED_ORIGINS"),
    csrfSecret: str(env, "CSRF_SECRET") || DEV_CSRF_SECRET,
    csrfCookieSecure: bool(env, "CSRF_COOKIE_SECURE", production),
    timeZone: str(env, "TIME_ZONE", "America/Sao_Paulo") || "America/Sao_Paulo",
    email,
    whatsappNumber: str(env, "WHATSAPP_NUMBER"),
    ipHashSalt: str(env, "IP_HASH_SALT"),
    rateLimitLeads,
    rateLimitContact,
    privacyPolicyVersion: str(env, "PRIVACY_POLICY_VERSION", "2026-12-v1.1") || "2026-12-v1.1",
    viteDevMode: !production && bool(env, "VITE_DEV_MODE", false),
    viteDevServerUrl: str(env, "VITE_DEV_SERVER_URL", "http://localhost:5173").replace(/\/+$/, ""),
    secureSslRedirect: bool(env, "SECURE_SSL_REDIRECT", false),
    hstsSeconds: int(env, "SECURE_HSTS_SECONDS", 0),
    hstsIncludeSubdomains: bool(env, "SECURE_HSTS_INCLUDE_SUBDOMAINS", false),
    hstsPreload: bool(env, "SECURE_HSTS_PRELOAD", false),
    useProxySslHeader: bool(env, "USE_PROXY_SSL_HEADER", false),
    cspMode,
  };
}

/**
 * Warns about a Resend key that meets a backend or sender that cannot use it.
 *
 * Port of the Django system checks `engendrar.W001` and `engendrar.W002`; the
 * messages never carry the key.
 */
export function emailWarnings(config: Config): string[] {
  if (!config.email.usesResend) return [];
  const warnings: string[] = [];
  if (config.email.backend !== "smtp") {
    warnings.push(
      "RESEND_API_KEY is set but EMAIL_BACKEND is not smtp: no e-mail will go through the Resend.",
    );
  }
  const address = /<([^>]+)>/.exec(config.email.defaultFrom)?.[1] ?? config.email.defaultFrom;
  const domain = address.split("@").at(-1)?.toLowerCase() ?? "";
  if (["gmail.com", "outlook.com", "hotmail.com", "yahoo.com"].includes(domain)) {
    warnings.push(
      `DEFAULT_FROM_EMAIL uses ${domain}, which the Resend does not accept as a sender.`,
    );
  }
  return warnings;
}
