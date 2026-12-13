import request from "supertest";
import { describe, expect, it } from "vitest";
import { ConfigError, emailWarnings, loadConfig, missingProductionVariables } from "../config.js";
import type { Request } from "express";
import { createToken, csrfFailure } from "../csrf.js";
import { renderPolicy } from "../policy.js";
import { cspDirectives, cspHeader } from "../security.js";
import { csrfToken, makeApp, TEST_ENV } from "./helpers.js";

const PRODUCTION = {
  NODE_ENV: "production",
  CSRF_SECRET: "c".repeat(48),
  ALLOWED_HOSTS: "engendrar.ind.br,www.engendrar.ind.br",
  SITE_URL: "https://engendrar.ind.br",
  IP_HASH_SALT: "salt",
  WHATSAPP_NUMBER: "5531999999999",
  NOTIFICATION_RECIPIENTS: "equipe@engendrar.ind.br",
  RESEND_API_KEY: "re_test_key",
  PORT: "3000",
};

describe("security headers", () => {
  it.each(["/", "/api/services/", "/api/whatsapp/", "/rota-inexistente"])(
    "are set on %s",
    async (route) => {
      const { app } = makeApp();
      const response = await request(app).get(route).set("Host", "testserver");
      const policy = response.headers["permissions-policy"];
      for (const feature of ["camera=()", "geolocation=()", "clipboard-write=()"]) {
        expect(policy).toContain(feature);
      }
      expect(response.headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
      expect(response.headers["cross-origin-opener-policy"]).toBe("same-origin");
      expect(response.headers["x-frame-options"]).toBe("DENY");
      expect(response.headers["x-content-type-options"]).toBe("nosniff");
      expect(response.headers["x-powered-by"]).toBeUndefined();
    },
  );

  it("sends the CSP in the configured mode", async () => {
    const report = await request(makeApp().app).get("/").set("Host", "testserver");
    const csp = report.headers["content-security-policy-report-only"];
    for (const part of [
      "default-src 'self'",
      "'wasm-unsafe-eval'",
      "blob:",
      "object-src 'none'",
      "frame-ancestors 'none'",
    ]) {
      expect(csp).toContain(part);
    }
    expect(report.headers["content-security-policy"]).toBeUndefined();
    const enforce = await request(makeApp({ CSP_MODE: "enforce" }).app)
      .get("/")
      .set("Host", "testserver");
    expect(enforce.headers["content-security-policy"]).toContain("upgrade-insecure-requests");
    expect(enforce.headers["content-security-policy-report-only"]).toBeUndefined();
    const off = await request(makeApp({ CSP_MODE: "off" }).app)
      .get("/")
      .set("Host", "testserver");
    expect(off.headers["content-security-policy"]).toBeUndefined();
    expect(off.headers["content-security-policy-report-only"]).toBeUndefined();
    expect(() => loadConfig({ ...TEST_ENV, CSP_MODE: "enforcing" })).toThrow("Invalid CSP_MODE");
  });

  it("keeps the production policy free of development sources and unsafe-inline", () => {
    const production = cspHeader(cspDirectives(null, "n"), false);
    expect(production).not.toContain("localhost");
    expect(production).not.toContain("nonce");
    const dev = cspHeader(cspDirectives("https://localhost:5173", "n0"), false);
    expect(dev).toContain("script-src 'self' 'wasm-unsafe-eval' https://localhost:5173 'nonce-n0'");
    expect(dev).toContain("connect-src 'self' blob: https://localhost:5173 wss://localhost:5173");
    expect(dev).not.toContain("unsafe-inline");
    expect(dev).toContain("object-src 'none'");
  });

  it("redirects to HTTPS and sends HSTS behind the proxy, health exempt", async () => {
    const { app } = makeApp({
      SECURE_SSL_REDIRECT: "true",
      USE_PROXY_SSL_HEADER: "true",
      SECURE_HSTS_SECONDS: "31536000",
      SECURE_HSTS_INCLUDE_SUBDOMAINS: "true",
      SECURE_HSTS_PRELOAD: "true",
    });
    const plain = await request(app).get("/projetos?x=1").set("Host", "engendrar.ind.br");
    expect([plain.status, plain.headers.location]).toEqual([
      301,
      "https://engendrar.ind.br/projetos?x=1",
    ]);
    expect((await request(app).get("/health/").set("Host", "engendrar.ind.br")).status).toBe(200);
    const secure = await request(app)
      .get("/")
      .set("Host", "engendrar.ind.br")
      .set("X-Forwarded-Proto", "https");
    expect(secure.status).toBe(200);
    expect(secure.headers["strict-transport-security"]).toBe(
      "max-age=31536000; includeSubDomains; preload",
    );
  });

  it("refuses a host outside ALLOWED_HOSTS with 400", async () => {
    const { app } = makeApp({ ALLOWED_HOSTS: "engendrar.ind.br,.example.org" });
    expect((await request(app).get("/").set("Host", "evil.example")).status).toBe(400);
    expect((await request(app).get("/").set("Host", "engendrar.ind.br")).status).toBe(200);
    expect((await request(app).get("/").set("Host", "www.example.org")).status).toBe(200);
    expect((await request(app).get("/health/").set("Host", "evil.example")).status).toBe(200);
  });

  it("refuses a latin1 X-CSRFToken of the cookie's length instead of throwing", () => {
    const config = loadConfig(TEST_ENV);
    const token = createToken(config.csrfSecret);
    const req = {
      method: "POST",
      headers: {
        host: "testserver",
        cookie: `csrftoken=${token}`,
        "x-csrftoken": "é" + token.slice(1),
      },
      socket: {},
    } as unknown as Request;
    expect(csrfFailure(req, config)).toBe("token");
  });

  it("sets a readable, signed CSRF cookie that is Secure in production", async () => {
    const { agent } = makeApp();
    const response = await agent.get("/api/csrf/").set("Host", "testserver");
    expect(response.status).toBe(204);
    expect(response.headers["cache-control"]).toContain("no-store");
    const cookie = ([] as string[]).concat(response.headers["set-cookie"] ?? [])[0]!;
    expect(cookie).toMatch(
      /^csrftoken=[\w-]{32}\.[\w-]{43}; Max-Age=31449600; Path=\/; Expires=.+; SameSite=Lax$/,
    );
    expect(cookie).not.toContain("HttpOnly");
    const token = await csrfToken(agent);
    expect(await csrfToken(agent)).toBe(token);
    const secure = makeApp({ CSRF_COOKIE_SECURE: "true" });
    const secureCookie = (await secure.agent.get("/api/csrf/").set("Host", "testserver")).headers[
      "set-cookie"
    ];
    expect(String(secureCookie)).toContain("Secure");
  });
});

describe("configuration", () => {
  it("lists every missing production variable", () => {
    expect(missingProductionVariables({ NODE_ENV: "production" })).toEqual([
      "CSRF_SECRET",
      "ALLOWED_HOSTS",
      "SITE_URL",
      "IP_HASH_SALT",
      "WHATSAPP_NUMBER",
      "NOTIFICATION_RECIPIENTS",
      "RESEND_API_KEY",
      "PORT",
    ]);
    expect(missingProductionVariables(PRODUCTION)).toEqual([]);
    expect(() => loadConfig({ NODE_ENV: "production" })).toThrow(ConfigError);
  });

  it("rejects a short secret and a wildcard host; accepts EMAIL_HOST_USER as recipient", () => {
    expect(missingProductionVariables({ ...PRODUCTION, CSRF_SECRET: "short" })).toEqual([
      "CSRF_SECRET",
    ]);
    expect(missingProductionVariables({ ...PRODUCTION, ALLOWED_HOSTS: "*" })).toEqual([
      "ALLOWED_HOSTS",
    ]);
    expect(
      missingProductionVariables({
        ...PRODUCTION,
        NOTIFICATION_RECIPIENTS: "",
        RESEND_API_KEY: "",
        EMAIL_HOST: "smtp.gmail.com",
        EMAIL_HOST_USER: "contato@example.com",
      }),
    ).toEqual([]);
  });

  it("uses the Resend SMTP when the key is set, the environment otherwise", () => {
    const resend = loadConfig({
      ...TEST_ENV,
      RESEND_API_KEY: " re_key ",
      EMAIL_HOST: "smtp.gmail.com",
      EMAIL_PORT: "25",
    });
    expect(resend.email).toMatchObject({
      host: "smtp.resend.com",
      port: 587,
      user: "resend",
      password: "re_key",
      useTls: true,
    });
    const gmail = loadConfig({
      ...TEST_ENV,
      RESEND_API_KEY: "  ",
      EMAIL_HOST: "smtp.gmail.com",
      EMAIL_HOST_USER: "u@gmail.com",
    });
    expect(gmail.email).toMatchObject({
      host: "smtp.gmail.com",
      user: "u@gmail.com",
      usesResend: false,
    });
    expect(
      loadConfig({ ...TEST_ENV, EMAIL_BACKEND: "django.core.mail.backends.console.EmailBackend" })
        .email.backend,
    ).toBe("console");
    expect(() => loadConfig({ ...TEST_ENV, EMAIL_BACKEND: "sendmail" })).toThrow(ConfigError);
  });

  it("warns about a Resend key with a non-SMTP backend or a free sender, never showing the key", () => {
    const warnings = emailWarnings(
      loadConfig({
        ...TEST_ENV,
        RESEND_API_KEY: "re_secret",
        EMAIL_BACKEND: "console",
        DEFAULT_FROM_EMAIL: "X <a@gmail.com>",
      }),
    );
    expect(warnings).toHaveLength(2);
    expect(warnings.join(" ")).not.toContain("re_secret");
    expect(
      emailWarnings(loadConfig({ ...TEST_ENV, EMAIL_BACKEND: "smtp", RESEND_API_KEY: "re" })),
    ).toEqual([]);
    expect(emailWarnings(loadConfig(TEST_ENV))).toEqual([]);
  });

  it("defaults the CSRF cookie to Secure only in production", () => {
    expect(loadConfig(TEST_ENV).csrfCookieSecure).toBe(false);
    expect(loadConfig(PRODUCTION).csrfCookieSecure).toBe(true);
  });
});

describe("privacy policy source", () => {
  it("cuts at the marker even without a separator and never serves the appendix", () => {
    const source =
      "# Política\n\nTexto público.\n\n<!-- FIM DO CONTEÚDO PÚBLICO -->\n\n## Apêndice interno\nSegredo";
    const html = renderPolicy(source);
    expect(html).toContain("Texto público.");
    expect(html).not.toContain("Apêndice interno");
    expect(html).not.toContain("FIM DO CONTEÚDO PÚBLICO");
  });

  it("drops a draft banner before the first rule and renders tables and code", () => {
    const source =
      "Status: rascunho\n\n---\n\n| A | B |\n| - | - |\n| 1 | 2 |\n\n```\ncódigo\n```\n\n<contato@example.com>\n<!-- FIM DO CONTEÚDO PÚBLICO -->\nInterno";
    const html = renderPolicy(source);
    expect(html).not.toContain("Status:");
    expect(html).toContain("<table>");
    expect(html).toContain("<code>código\n</code>");
    expect(html).toContain('href="&#109;&#97;&#105;&#108;&#116;&#111;&#58;');
    expect(html).not.toContain("Interno");
  });
});
