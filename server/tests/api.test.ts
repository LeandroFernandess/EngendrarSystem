import http from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { getClientIp, hashIp, normalizeIp } from "../clientIp.js";
import { MAX_BODY_BYTES, parseJsonBody } from "../http.js";
import { Localities } from "../localities.js";
import type { FetchFn } from "../localities.js";
import { parseRateLimitSpec, RateLimiter } from "../rateLimit.js";
import { csrfToken, makeApp, VALID_CONTACT, VALID_LEAD } from "./helpers.js";

/** A writer that posts JSON the way the SPA does. */
async function writer(overrides: Record<string, string> = {}) {
  const env = makeApp(overrides);
  const token = await csrfToken(env.agent);
  const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
    env.agent
      .post(path)
      .set("Host", "testserver")
      .set("X-Forwarded-For", "201.44.10.2")
      .set("Content-Type", "application/json")
      .set({ "X-CSRFToken": token, ...headers })
      .send(typeof body === "string" ? body : JSON.stringify(body));
  return { ...env, token, post };
}

describe("parseJsonBody", () => {
  const app = express();
  app.post("/", async (req, res) => {
    const result = await parseJsonBody(req);
    res.json(result.error ? { status: result.error.status } : { data: result.data });
  });
  const post = (body: string | Buffer, type = "application/json") =>
    request(app)
      .post("/")
      .set("Content-Type", type)
      .serialize((raw: unknown) => raw as string)
      .send(body as string);

  it("returns an object, an empty body as {} and decodes UTF-8", async () => {
    expect((await post('{"company": "Engendrar"}')).body).toEqual({
      data: { company: "Engendrar" },
    });
    expect((await post("")).body).toEqual({ data: {} });
    expect((await post('{"company": "Construção — São Paulo"}')).body.data.company).toBe(
      "Construção — São Paulo",
    );
  });

  it("rejects a wrong type (415), invalid UTF-8, JSON or a non-object (400)", async () => {
    expect((await post('{"x": 1}', "text/plain")).body).toEqual({ status: 415 });
    expect((await post(Buffer.from('{"company": "\xff\xfe"}', "latin1"))).body).toEqual({
      status: 400,
    });
    expect((await post('{"company": ')).body).toEqual({ status: 400 });
    expect((await post("[1, 2, 3]")).body).toEqual({ status: 400 });
  });

  it("accepts exactly 16 KiB and rejects one byte more (413)", async () => {
    const exact = `{"pad": [${Array.from({ length: 8187 }, () => "1").join(",")}]}`;
    expect(exact.length).toBe(MAX_BODY_BYTES);
    expect((await post(exact)).body.data).toBeDefined();
    expect((await post(`{"a": "${"z".repeat(MAX_BODY_BYTES + 1)}"}`)).body).toEqual({
      status: 413,
    });
  });

  it("caps a chunked body without Content-Length", async () => {
    const server = app.listen(0);
    try {
      const { port } = server.address() as AddressInfo;
      const body = await new Promise<string>((resolve, reject) => {
        const req = http.request(
          { port, method: "POST", path: "/", headers: { "Content-Type": "application/json" } },
          (res) => {
            let text = "";
            res.on("data", (chunk: Buffer) => (text += chunk.toString()));
            res.on("end", () => resolve(text));
          },
        );
        req.on("error", reject);
        for (let i = 0; i < 20; i += 1) req.write(`{"a": "${"z".repeat(1024)}"}`);
        req.end();
      });
      expect(JSON.parse(body)).toEqual({ status: 413 });
    } finally {
      server.close();
    }
  });
});

describe("client IP and hash", () => {
  const fake = (headers: Record<string, string>, remote = "201.44.10.2") =>
    ({ headers, socket: { remoteAddress: remote } }) as never;

  it("uses the last X-Forwarded-For value, trimmed, else the socket", () => {
    expect(getClientIp(fake({ "x-forwarded-for": "10.0.0.9, 189.5.100.20 " }))).toBe(
      "189.5.100.20",
    );
    expect(getClientIp(fake({}))).toBe("201.44.10.2");
    expect(getClientIp(fake({ "x-forwarded-for": "10.0.0.9, not-an-ip" }))).toBe("201.44.10.2");
    expect(normalizeIp("2001:0db8::1")).toBe("2001:db8::1");
    expect(normalizeIp("::ffff:127.0.0.1")).toBe("127.0.0.1");
  });

  it("hashes ip + salt with SHA-256", () => {
    const digest = hashIp("189.5.100.20", "test-salt");
    expect(digest).toMatch(/^[0-9a-f]{64}$/);
    expect(digest).toBe(hashIp("189.5.100.20", "test-salt"));
    expect(digest).not.toBe(hashIp("189.5.100.21", "test-salt"));
    expect(digest).not.toBe(hashIp("189.5.100.20", ""));
  });
});

describe("rate limit", () => {
  it("parses specs and rejects invalid ones", () => {
    expect(parseRateLimitSpec("5/h,20/d")).toEqual([
      { limit: 5, windowSeconds: 3600 },
      { limit: 20, windowSeconds: 86400 },
    ]);
    expect(() => parseRateLimitSpec("5/x")).toThrow();
    expect(() => parseRateLimitSpec("")).toThrow();
  });

  it("allows up to the limit per identity and returns Retry-After", () => {
    const limiter = new RateLimiter(() => 1_000_000_000);
    for (let i = 0; i < 5; i += 1) expect(limiter.hit("contact", "a", "5/h").allowed).toBe(true);
    const blocked = limiter.hit("contact", "a", "5/h");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfter).toBeGreaterThanOrEqual(1);
    expect(blocked.retryAfter).toBeLessThanOrEqual(3600);
    expect(limiter.hit("contact", "b", "5/h").allowed).toBe(true);
  });

  it("blocks on the daily window and resets with the window", () => {
    let now = 0;
    const limiter = new RateLimiter(() => now);
    expect(limiter.hit("leads", "a", "5/h,2/d").allowed).toBe(true);
    expect(limiter.hit("leads", "a", "5/h,2/d").allowed).toBe(true);
    const blocked = limiter.hit("leads", "a", "5/h,2/d");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfter).toBeLessThanOrEqual(86400);
    now = 86_400_000;
    expect(limiter.hit("leads", "a", "5/h,2/d").allowed).toBe(true);
  });
});

describe("POST /api/contact/", () => {
  it("returns 201 and e-mails the team", async () => {
    const { post, transport, config } = await writer();
    const response = await post("/api/contact/", VALID_CONTACT);
    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      ok: true,
      message: "Mensagem enviada. Responderemos em breve.",
    });
    expect(transport.outbox).toHaveLength(1);
    const mail = transport.outbox[0]!;
    expect(mail.subject).toBe(`Novo contato — ${VALID_CONTACT.company}`);
    expect(mail.from).toBe(config.email.defaultFrom);
    expect(mail.replyTo).toEqual([VALID_CONTACT.email]);
    expect(mail.text).toContain(VALID_CONTACT.company);
    expect(mail.html).toContain("<table");
  });

  it("answers 503 when the provider fails", async () => {
    const { post, transport } = await writer();
    transport.failWith = new Error("smtp down");
    const response = await post("/api/contact/", VALID_CONTACT);
    expect(response.status).toBe(503);
    expect(response.body.error).toContain("Não conseguimos enviar");
  });

  it("rejects invalid fields with 400 and sends nothing", async () => {
    const { post, transport } = await writer({ RATE_LIMIT_CONTACT: "100/h" });
    for (const [field, value] of [
      ["phone", "(31) 9123-123"],
      ["email", "teste@mailinator.com"],
      ["email", "fabricio@fabricio.com"],
      ["company", "Metal\x00úrgica"],
      ["message", "abc"],
      ["message", "x".repeat(501)],
    ] as const) {
      const response = await post("/api/contact/", { ...VALID_CONTACT, [field]: value });
      expect(response.status).toBe(400);
      expect(response.body.fields).toHaveProperty(field);
    }
    expect(transport.outbox).toHaveLength(0);
  });

  it("answers the honeypot with the same 201 and sends nothing", async () => {
    const { post, transport } = await writer();
    const response = await post("/api/contact/", {
      ...VALID_CONTACT,
      website: "http://spam.example",
    });
    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      ok: true,
      message: "Mensagem enviada. Responderemos em breve.",
    });
    expect(transport.outbox).toHaveLength(0);
  });

  it("refuses a write without CSRF (403) and without a valid signature", async () => {
    const { post, transport, app } = await writer();
    expect((await post("/api/contact/", VALID_CONTACT, { "X-CSRFToken": "" })).status).toBe(403);
    const forged = "a".repeat(32) + "." + "b".repeat(43);
    const response = await request(app)
      .post("/api/contact/")
      .set("Host", "testserver")
      .set("Cookie", `csrftoken=${forged}`)
      .set("X-CSRFToken", forged)
      .set("Content-Type", "application/json")
      .send(JSON.stringify(VALID_CONTACT));
    expect(response.status).toBe(403);
    expect(response.body.error).toBe(
      "Sessão de envio expirada. Recarregue a página e tente de novo.",
    );
    expect(transport.outbox).toHaveLength(0);
  });

  it("refuses a cross-origin write and an HTTPS write without a same-site Referer", async () => {
    const { post } = await writer({ USE_PROXY_SSL_HEADER: "true" });
    expect(
      (await post("/api/contact/", VALID_CONTACT, { Origin: "https://evil.example" })).status,
    ).toBe(403);
    expect(
      (await post("/api/contact/", VALID_CONTACT, { Origin: "http://testserver" })).status,
    ).toBe(201);
    expect(
      (await post("/api/contact/", VALID_CONTACT, { "X-Forwarded-Proto": "https" })).status,
    ).toBe(403);
    expect(
      (
        await post("/api/contact/", VALID_CONTACT, {
          "X-Forwarded-Proto": "https",
          Referer: "https://testserver/seja-cliente",
        })
      ).status,
    ).toBe(201);
  });

  it("answers 405, 413 and 415", async () => {
    const { post, app } = await writer();
    const wrong = await request(app).get("/api/contact/").set("Host", "testserver");
    expect(wrong.status).toBe(405);
    expect(wrong.headers.allow).toBe("POST");
    expect(
      (await post("/api/contact/", JSON.stringify(VALID_CONTACT) + " ".repeat(16384))).status,
    ).toBe(413);
    expect(
      (await post("/api/contact/", VALID_CONTACT, { "Content-Type": "application/xml" })).status,
    ).toBe(415);
  });

  it("returns 503, not a false 201, with a non-delivering backend in production mode", async () => {
    const { post, logs } = await writer({ ALLOW_NON_DELIVERING_BACKEND: "false" });
    expect((await post("/api/contact/", VALID_CONTACT)).status).toBe(503);
    expect(
      logs.some((line) => line.level === "error" && line.message.includes("does not deliver")),
    ).toBe(true);
  });

  it("counts the honeypot and limits with 429 + Retry-After", async () => {
    const one = await writer({ RATE_LIMIT_CONTACT: "1/h" });
    expect((await one.post("/api/contact/", { ...VALID_CONTACT, website: "x" })).status).toBe(201);
    expect((await one.post("/api/contact/", { ...VALID_CONTACT, website: "x" })).status).toBe(429);
    const five = await writer();
    for (let i = 0; i < 5; i += 1)
      expect((await five.post("/api/contact/", VALID_CONTACT)).status).toBe(201);
    const limited = await five.post("/api/contact/", VALID_CONTACT);
    expect(limited.status).toBe(429);
    expect(limited.headers["retry-after"]).toBeDefined();
  });

  it("never logs personal data on a failure", async () => {
    const { post, transport, logs } = await writer();
    transport.failWith = new Error(`rejected ${VALID_CONTACT.email}`);
    await post("/api/contact/", VALID_CONTACT);
    const text = logs.map((line) => line.message).join("\n");
    expect(text).toContain("Notification e-mail failed: Error");
    for (const value of [
      VALID_CONTACT.email,
      VALID_CONTACT.company,
      "31912341234",
      "201.44.10.2",
    ]) {
      expect(text).not.toContain(value);
    }
  });
});

describe("GET /api/whatsapp/", () => {
  const app = (number = "+55 (31) 0000-0000") => makeApp({ WHATSAPP_NUMBER: number }).app;
  const text = (location: string) => new URL(location).searchParams.get("text");

  it("redirects to wa.me without cache, with the message of the origin", async () => {
    const response = await request(app())
      .get("/api/whatsapp/?origem=contato")
      .set("Host", "testserver");
    expect(response.status).toBe(302);
    expect(response.headers.location).toMatch(/^https:\/\/wa\.me\/553100000000\?text=/);
    expect(response.headers["cache-control"]).toBe("no-store");
    const seja = await request(app())
      .get("/api/whatsapp/?origem=seja-cliente")
      .set("Host", "testserver");
    expect(text(seja.headers.location)).toBe(
      "Olá! Quero ser cliente da Engendrar e gostaria de conversar sobre uma demanda.",
    );
  });

  it("falls back to the general message and drops form data", async () => {
    for (const origin of ["%3Cscript%3E", "blog", "000000"]) {
      const response = await request(app())
        .get(`/api/whatsapp/?origem=${origin}`)
        .set("Host", "testserver");
      expect(text(response.headers.location)).toBe("Olá, gostaria de solicitar um orçamento!");
    }
    const response = await request(app())
      .get("/api/whatsapp/?origem=contato&nome=attacker")
      .set("Host", "testserver");
    expect(response.headers.location).not.toContain("attacker");
  });

  it("allows GET and HEAD only, without CSRF", async () => {
    expect((await request(app()).head("/api/whatsapp/").set("Host", "testserver")).status).toBe(
      302,
    );
    const post = await request(app()).post("/api/whatsapp/").set("Host", "testserver");
    expect(post.status).toBe(405);
    expect(post.headers.allow).toBe("GET, HEAD");
  });

  it("answers 500 without revealing digits when the number is invalid", async () => {
    for (const number of ["", "123", "1234567890123456"]) {
      const response = await request(app(number)).get("/api/whatsapp/").set("Host", "testserver");
      expect(response.status).toBe(500);
      expect(response.text).not.toMatch(/\d{4}/);
    }
  });
});

describe("POST /api/leads/", () => {
  it("e-mails a valid lead with the services, CNPJ and policy version", async () => {
    const { post, transport } = await writer();
    const response = await post("/api/leads/", VALID_LEAD);
    expect(response.status).toBe(201);
    expect(response.body.message).toBe(
      "Recebemos sua solicitação e agradecemos o contato. Retornaremos em breve no seu e-mail ou WhatsApp.",
    );
    const body = transport.outbox[0]!.text;
    expect(body).toContain("11.222.333/0001-81");
    expect(body).toContain("Desenvolvimento de projetos mecânicos, máquinas e dispositivos");
    expect(body).toContain("Modelagem 3D e detalhamento técnico para fabricação");
    expect(body).toContain("versão 2026-12-v1.1");
  });

  it("sends an alphanumeric CNPJ formatted", async () => {
    const { post, transport } = await writer();
    expect((await post("/api/leads/", { ...VALID_LEAD, cnpj: "12.ABC.345/01DE-35" })).status).toBe(
      201,
    );
    expect(transport.outbox[0]!.text).toContain("12.ABC.345/01DE-35");
  });

  it("rejects invalid leads field by field", async () => {
    const { post, transport } = await writer({ RATE_LIMIT_LEADS: "100/h" });
    for (const [payload, field] of [
      [{ cnpj: "11.222.333/0001-82" }, "cnpj"],
      [{ cnpj: "00000000000000" }, "cnpj"],
      [{ segment: "other" }, "segment_other"],
      [{ services: [] }, "services"],
      [{ privacy_consent: false }, "privacy_consent"],
      [{ phone: "(31) 1234-12345" }, "phone"],
      [{ description: "curta" }, "description"],
    ] as const) {
      const response = await post("/api/leads/", { ...VALID_LEAD, ...payload });
      expect(response.status).toBe(400);
      expect(response.body.fields).toHaveProperty(field);
    }
    expect(transport.outbox).toHaveLength(0);
    expect(
      (await post("/api/leads/", { ...VALID_LEAD, email: "responsavel@gmail.com" })).status,
    ).toBe(201);
  });

  it("handles honeypot, CSRF, 405, 413, 415, 503 and 429", async () => {
    const { post, transport, app } = await writer({ RATE_LIMIT_LEADS: "5/h" });
    expect((await post("/api/leads/", { ...VALID_LEAD, website: "x" })).status).toBe(201);
    expect(transport.outbox).toHaveLength(0);
    expect((await post("/api/leads/", VALID_LEAD, { "X-CSRFToken": "" })).status).toBe(403);
    const wrong = await request(app).get("/api/leads/").set("Host", "testserver");
    expect([wrong.status, wrong.headers.allow]).toEqual([405, "POST"]);
    expect((await post("/api/leads/", JSON.stringify(VALID_LEAD) + " ".repeat(16384))).status).toBe(
      413,
    );
    expect(
      (await post("/api/leads/", VALID_LEAD, { "Content-Type": "application/xml" })).status,
    ).toBe(415);
    transport.failWith = new Error("down");
    expect((await post("/api/leads/", VALID_LEAD)).status).toBe(503);
    transport.failWith = null;
    for (let i = 0; i < 3; i += 1) await post("/api/leads/", VALID_LEAD);
    const limited = await post("/api/leads/", VALID_LEAD);
    expect(limited.status).toBe(429);
    expect(limited.headers["retry-after"]).toBeDefined();
  });
});

describe("read-only APIs", () => {
  it("lists the six official services and refuses POST", async () => {
    const { agent } = makeApp();
    const response = await agent.get("/api/services/").set("Host", "testserver");
    expect(response.body.map((service: { code: string }) => service.code)).toEqual([
      "mechanical_design",
      "modeling_detailing",
      "components_assemblies",
      "steel_structures",
      "bom_documentation",
      "technical_support",
    ]);
    expect(response.body[0]).toHaveProperty("description");
    const token = await csrfToken(agent);
    const post = await agent
      .post("/api/services/")
      .set("Host", "testserver")
      .set("X-CSRFToken", token);
    expect(post.status).toBe(405);
  });

  it("serves the project list and detail with cache, and 404 for an unknown slug", async () => {
    const { app, ctx } = makeApp();
    const list = await request(app).get("/api/projects/").set("Host", "testserver");
    expect(list.body.map((p: { slug: string }) => p.slug)).toEqual(
      ctx.catalog.projects.map((p) => p.slug),
    );
    expect(list.headers["cache-control"]).toBe("public, max-age=300");
    const slug = ctx.catalog.projects[0]!.slug;
    const detail = await request(app).get(`/api/projects/${slug}/`).set("Host", "testserver");
    expect(detail.body.images.length).toBeGreaterThan(0);
    expect(detail.headers["cache-control"]).toBe("public, max-age=300");
    const missing = await request(app).get("/api/projects/inexistente/").set("Host", "testserver");
    expect([missing.status, missing.body]).toEqual([404, { error: "Projeto não encontrado." }]);
  });

  it("serves the policy without the internal appendix, cached for 5 minutes", async () => {
    const { app } = makeApp();
    const response = await request(app).get("/api/privacy-policy/").set("Host", "testserver");
    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toBe("application/json");
    expect(response.headers["cache-control"]).toBe("public, max-age=300");
    expect(response.body.version).toBe("2026-12-v1.1");
    expect(response.body.html).toContain("<h2>1. Quem é o controlador dos dados</h2>");
    expect(response.body.html).toContain("Seus direitos");
    for (const internal of [
      "Status:",
      "Fonte da página:",
      "Apêndice interno",
      "Checklist de liberação",
      "FIM DO CONTEÚDO PÚBLICO",
    ]) {
      expect(response.body.html).not.toContain(internal);
    }
    expect((await request(app).post("/api/privacy-policy/").set("Host", "testserver")).status).toBe(
      403,
    );
  });

  it("answers 500 when the policy cannot be read", async () => {
    const { createApp } = await import("../app.js");
    const { loadConfig } = await import("../config.js");
    const { TEST_ENV, captureLogger } = await import("./helpers.js");
    const { app } = createApp({
      config: loadConfig(TEST_ENV),
      logger: captureLogger().logger,
      paths: { privacyPolicy: "/nonexistent/politica.md" },
    });
    const response = await request(app).get("/api/privacy-policy/").set("Host", "testserver");
    expect([response.status, response.body]).toEqual([500, { error: "Política indisponível." }]);
  });
});

describe("IBGE localities", () => {
  const states = [
    { sigla: "AC", nome: "Acre" },
    ...Array.from({ length: 26 }, (_, i) => ({ sigla: "X", nome: String(i) })),
  ];
  const reply = (payload: unknown, status = 200): FetchFn => {
    const calls: string[] = [];
    const fn: FetchFn & { calls?: string[] } = async (url) => {
      calls.push(url);
      return new Response(typeof payload === "string" ? payload : JSON.stringify(payload), {
        status,
      });
    };
    fn.calls = calls;
    return fn;
  };

  it("serves the 27 states from IBGE and caches them", async () => {
    const { UF } = await import("../validation/choices.js");
    const payload = UF.map(([sigla, nome]) => ({ sigla, nome }));
    const fetchFn = reply(payload) as FetchFn & { calls: string[] };
    const { app } = makeApp({}, { fetchFn });
    const first = await request(app).get("/api/localidades/ufs/").set("Host", "testserver");
    const second = await request(app).get("/api/localidades/ufs/").set("Host", "testserver");
    expect(first.body).toHaveLength(27);
    expect(first.body).toContainEqual({ sigla: "MG", nome: "Minas Gerais" });
    expect(second.body).toEqual(first.body);
    expect(fetchFn.calls).toHaveLength(1);
    expect(
      fetchFn.calls[0]!.startsWith("https://servicodados.ibge.gov.br/api/v1/localidades"),
    ).toBe(true);
  });

  it("falls back to the static list when IBGE is down or incomplete", async () => {
    const down = await request(makeApp().app)
      .get("/api/localidades/ufs/")
      .set("Host", "testserver");
    expect(down.body).toHaveLength(27);
    expect(down.body[0]).toEqual({ sigla: "AC", nome: "Acre" });
    const partial = new Localities(reply(states.slice(0, 3)), () => 0, { warn: () => {} });
    expect(await partial.states()).toHaveLength(27);
  });

  it("lists municipalities, 404 for an unknown UF that never reaches IBGE, 503 on failure", async () => {
    const fetchFn = reply([
      { nome: "Abadia dos Dourados" },
      { nome: "Belo Horizonte" },
      { nome: "Contagem" },
    ]) as FetchFn & {
      calls: string[];
    };
    const { app } = makeApp({}, { fetchFn });
    const response = await request(app)
      .get("/api/localidades/ufs/mg/municipios/")
      .set("Host", "testserver");
    expect(response.body).toEqual(["Abadia dos Dourados", "Belo Horizonte", "Contagem"]);
    expect(fetchFn.calls[0]).toContain("/estados/MG/municipios");
    for (const state of ["XX", "../estados", "MG%2F..", "mgx"]) {
      const unknown = await request(app)
        .get(`/api/localidades/ufs/${state}/municipios/`)
        .set("Host", "testserver");
      expect(unknown.status).toBe(404);
    }
    expect(fetchFn.calls).toHaveLength(1);
    for (const bad of [reply("<html>"), reply([]), reply([], 500)]) {
      const failed = await request(makeApp({}, { fetchFn: bad }).app)
        .get("/api/localidades/ufs/RJ/municipios/")
        .set("Host", "testserver");
      expect(failed.status).toBe(503);
    }
  });
});
