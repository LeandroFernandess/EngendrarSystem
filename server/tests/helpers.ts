import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import request from "supertest";
import { createApp } from "../app.js";
import { loadConfig } from "../config.js";
import type { FetchFn } from "../localities.js";
import { MemoryTransport } from "../mail.js";
import type { Logger } from "../mail.js";

export const FIXTURES = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures");
export const FIXED_NOW = new Date("2026-12-13T15:30:00Z");

/** The synthetic environment the Django fixtures were captured with. */
export const TEST_ENV: Record<string, string> = {
  NODE_ENV: "test",
  SITE_URL: "https://engendrar.ind.br",
  ALLOWED_HOSTS: "127.0.0.1,localhost,testserver,engendrar.ind.br",
  CSRF_SECRET: randomBytes(32).toString("hex"),
  EMAIL_BACKEND: "memory",
  DEFAULT_FROM_EMAIL: "Engendrar Soluções Mecânicas <nao-responda@engendrar.ind.br>",
  NOTIFICATION_RECIPIENTS: "equipe@engendrar.ind.br",
  WHATSAPP_NUMBER: "5531999999999",
  IP_HASH_SALT: "fixture-salt",
  RATE_LIMIT_LEADS: "5/h,20/d",
  RATE_LIMIT_CONTACT: "5/h",
  PRIVACY_POLICY_VERSION: "2026-12-v1.1",
  CSP_MODE: "report_only",
};

export interface CapturedLog {
  level: "info" | "warn" | "error";
  message: string;
}

/** A logger that keeps every line, to assert on what reaches the logs. */
export function captureLogger(): { logger: Logger; lines: CapturedLog[] } {
  const lines: CapturedLog[] = [];
  return {
    lines,
    logger: {
      info: (message) => lines.push({ level: "info", message }),
      warn: (message) => lines.push({ level: "warn", message }),
      error: (message) => lines.push({ level: "error", message }),
    },
  };
}

/** A fetch that fails like an unreachable IBGE. */
export const failingFetch: FetchFn = async () => {
  throw new TypeError("fetch failed");
};

/** Builds a test application with the memory transport. */
export function makeApp(
  overrides: Record<string, string> = {},
  options: { fetchFn?: FetchFn; transport?: MemoryTransport } = {},
) {
  const config = loadConfig({ ...TEST_ENV, ...overrides });
  const transport = options.transport ?? new MemoryTransport();
  const { logger, lines } = captureLogger();
  const { app, ctx } = createApp({
    config,
    transport,
    logger,
    fetchFn: options.fetchFn ?? failingFetch,
    now: () => FIXED_NOW,
  });
  return { app, ctx, config, transport, logs: lines, agent: request.agent(app) };
}

/** Gets the CSRF token the SPA would receive, keeping the cookie on the agent. */
export async function csrfToken(agent: ReturnType<typeof request.agent>): Promise<string> {
  const response = await agent.get("/api/csrf/").set("Host", "testserver");
  const cookie = ([] as string[])
    .concat(response.headers["set-cookie"] ?? [])
    .find((item) => item.startsWith("csrftoken="));
  if (!cookie) throw new Error("csrftoken cookie missing");
  return cookie.split(";")[0]!.slice("csrftoken=".length);
}

/** Reads one Django fixture. */
export function fixture(name: string): {
  status: number;
  headers: Record<string, string>;
  json?: unknown;
  text?: string;
} {
  return JSON.parse(readFileSync(path.join(FIXTURES, "django", `${name}.json`), "utf8"));
}

/** Normalizes a shell for comparison: nonce, Vite asset hashes and whitespace. */
export function normalizeShell(html: string): string {
  return html
    .replace(/\s*nonce="[^"]*"/g, ' nonce="NONCE"')
    .replace(/\/static\/assets\/([\w-]+?)-[\w-]{8}\.(js|css)/g, "/static/assets/$1-HASH.$2")
    .replace(/>\s+</g, "><")
    .replace(/\s+/g, " ")
    .trim();
}

export const VALID_CONTACT = {
  company: "Metalúrgica São Paulo Ltda",
  phone: "(31) 9 1234-1234",
  email: "contato@metalurgica.com.br",
  message: "Preciso de um projeto mecânico para linha de paletização.",
};

export const VALID_LEAD = {
  cnpj: "11.222.333/0001-81",
  legal_name: "Metalúrgica São Paulo Ltda",
  trade_name: "MetalSP",
  contact_name: "Ana Ferreira",
  job_title: "Gerente de compras",
  email: "compras@metalurgica.com.br",
  phone: "(31) 9 1234-1234",
  city: "Contagem",
  state: "MG",
  segment: "metalworking",
  services: ["mechanical_design", "modeling_detailing"],
  demand_type: "recurring",
  desired_deadline: "days_30",
  description:
    "Precisamos de apoio em projetos mecânicos para a linha de montagem com recorrência mensal.",
  referral_source: "google",
  privacy_consent: true,
};
