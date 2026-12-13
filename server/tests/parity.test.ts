/**
 * Parity with the Django app: every fixture captured from it before the
 * migration (synthetic data) must match the Node response after normalizing
 * the CSP nonce, the Vite asset hashes and whitespace.
 */
import { describe, expect, it } from "vitest";
import type { Response } from "supertest";
import { csrfToken, fixture, makeApp, normalizeShell } from "./helpers.js";

const CONTACT = {
  company: "Metalúrgica Exemplo Ltda",
  phone: "(31) 9 1234-1234",
  email: "compras@metalurgica-exemplo.com.br",
  message: "Preciso de um projeto mecânico para uma linha de paletização <teste & cia>.",
};
const LEAD = {
  cnpj: "11.222.333/0001-81",
  legal_name: "Metalúrgica Exemplo Ltda",
  trade_name: "MetalEx",
  contact_name: "Ana Exemplo",
  job_title: "Gerente de compras",
  email: "compras@metalurgica-exemplo.com.br",
  phone: "(31) 9 1234-1234",
  city: "Contagem",
  state: "MG",
  segment: "other",
  segment_other: "Automação",
  services: ["mechanical_design", "modeling_detailing"],
  demand_type: "recurring",
  desired_deadline: "days_30",
  description: "Precisamos de apoio em projetos mecânicos para a linha de montagem <A&B>.",
  referral_source: "google",
  privacy_consent: true,
};

const COMPARED_HEADERS = [
  "content-type",
  "cache-control",
  "location",
  "allow",
  "permissions-policy",
  "referrer-policy",
  "x-frame-options",
  "x-content-type-options",
  "cross-origin-opener-policy",
  "content-security-policy-report-only",
];

/** Asserts status, headers and body of a Node response against a Django fixture. */
function expectParity(name: string, response: Response, { shell = false } = {}) {
  const expected = fixture(name);
  expect(response.status, name).toBe(expected.status);
  for (const header of COMPARED_HEADERS) {
    const djangoName = Object.keys(expected.headers).find((key) => key.toLowerCase() === header);
    expect(response.headers[header], `${name}: ${header}`).toBe(
      djangoName ? expected.headers[djangoName] : undefined,
    );
  }
  if (expected.json !== undefined) {
    expect(JSON.parse(response.text), name).toEqual(expected.json);
  } else if (shell) {
    expect(normalizeShell(response.text), name).toBe(normalizeShell(expected.text ?? ""));
  } else {
    expect(response.text ?? "", name).toBe(expected.text ?? "");
  }
}

describe("parity with the Django fixtures", () => {
  it.each([
    ["/", "shell-home"],
    ["/projetos", "shell-projetos"],
    ["/projetos/garfo-paleteiro", "shell-projeto-detalhe"],
    ["/seja-cliente", "shell-seja-cliente"],
    ["/politica-de-privacidade", "shell-politica"],
    ["/rota-inexistente", "shell-404"],
    ["/projetos/projeto-inexistente", "shell-projeto-404"],
  ])("shell %s", async (route, name) => {
    const { app } = makeApp();
    const { default: request } = await import("supertest");
    expectParity(name, await request(app).get(route).set("Host", "testserver"), { shell: true });
  });

  it.each([
    ["/contato", "redirect-contato"],
    ["/health/", "health"],
    ["/robots.txt", "robots"],
    ["/sitemap.xml", "sitemap"],
    ["/api/services/", "api-services"],
    ["/api/projects/", "api-projects"],
    ["/api/projects/garfo-paleteiro/", "api-project-detail"],
    ["/api/projects/inexistente/", "api-project-404"],
    ["/api/whatsapp/", "api-whatsapp-geral"],
    ["/api/whatsapp/?origem=seja-cliente", "api-whatsapp-seja-cliente"],
    ["/api/contact/", "api-contact-get-405"],
    ["/api/localidades/ufs/", "api-ufs-fallback"],
    ["/api/localidades/ufs/MG/municipios/", "api-municipios-503"],
    ["/api/localidades/ufs/XX/municipios/", "api-municipios-404"],
  ])("GET %s", async (route, name) => {
    const { app } = makeApp();
    const { default: request } = await import("supertest");
    expectParity(name, await request(app).get(route).set("Host", "testserver"));
  });

  it("POST /api/whatsapp/ is 405", async () => {
    const { app } = makeApp();
    const { default: request } = await import("supertest");
    expectParity(
      "api-whatsapp-post-405",
      await request(app).post("/api/whatsapp/").set("Host", "testserver"),
    );
  });

  it("GET /api/privacy-policy/ serves the same public text", async () => {
    const { app } = makeApp();
    const { default: request } = await import("supertest");
    const response = await request(app).get("/api/privacy-policy/").set("Host", "testserver");
    const expected = fixture("api-privacy-policy");
    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toBe(expected.headers["Content-Type"]);
    expect(response.headers["cache-control"]).toBe(expected.headers["Cache-Control"]);
    const body = JSON.parse(response.text) as { version: string; html: string };
    const django = expected.json as { version: string; html: string };
    expect(body.version).toBe(django.version);
    const text = (html: string) =>
      html
        .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
        .replace(/<[^>]+>/g, " ")
        .replace(/&quot;/g, '"')
        .replace(/&#39;|&#x27;/g, "'")
        .replace(/\s+/g, " ")
        .trim();
    expect(text(body.html)).toBe(text(django.html));
  });

  it("GET /api/csrf/ answers 204 without cache", async () => {
    const { app } = makeApp();
    const { default: request } = await import("supertest");
    expectParity("api-csrf", await request(app).get("/api/csrf/").set("Host", "testserver"));
  });

  it("write APIs match status, headers and bodies", async () => {
    const { agent, transport } = makeApp();
    const token = await csrfToken(agent);
    const post = (path: string, body: unknown, type = "application/json") =>
      agent
        .post(path)
        .set("Host", "testserver")
        .set("X-Forwarded-For", "201.44.10.2")
        .set("X-CSRFToken", token)
        .set("Content-Type", type)
        .send(typeof body === "string" ? body : JSON.stringify(body));

    expectParity("api-contact-201", await post("/api/contact/", CONTACT));
    expectParity("api-leads-201", await post("/api/leads/", LEAD));
    expect(transport.outbox).toHaveLength(2);

    const contactMail = fixture("email-contact") as unknown as Record<string, unknown>;
    const leadMail = fixture("email-lead") as unknown as Record<string, unknown>;
    for (const [message, expected] of [
      [transport.outbox[0]!, contactMail],
      [transport.outbox[1]!, leadMail],
    ] as const) {
      expect(message.subject).toBe(expected.subject);
      expect(message.from).toBe(expected.from);
      expect(message.to).toEqual(expected.to);
      expect(message.replyTo).toEqual(expected.reply_to);
      expect(message.text).toBe(expected.text);
      expect(message.html).toBe(expected.html);
    }

    expectParity("api-contact-400", await post("/api/contact/", { ...CONTACT, phone: "123" }));
    expectParity(
      "api-leads-400",
      await post("/api/leads/", {
        ...LEAD,
        cnpj: "11.222.333/0001-82",
        services: [],
        privacy_consent: false,
      }),
    );
    expectParity("api-leads-400-empty", await post("/api/leads/", {}));
    expectParity(
      "api-contact-413",
      await post("/api/contact/", JSON.stringify(CONTACT) + " ".repeat(16384)),
    );
    expectParity("api-contact-415", await post("/api/contact/", CONTACT, "application/xml"));
    expectParity("api-contact-400-json", await post("/api/contact/", '{"company": '));
  });

  it("429 and 503 match", async () => {
    const { agent, transport } = makeApp();
    const token = await csrfToken(agent);
    const post = (path: string, body: unknown) =>
      agent
        .post(path)
        .set("Host", "testserver")
        .set("X-Forwarded-For", "201.44.10.2")
        .set("X-CSRFToken", token)
        .set("Content-Type", "application/json")
        .send(JSON.stringify(body));
    for (let i = 0; i < 5; i += 1) await post("/api/contact/", { ...CONTACT, website: "x" });
    const limited = await post("/api/contact/", CONTACT);
    const expected = fixture("api-contact-429");
    expect(limited.status).toBe(429);
    expect(limited.headers["content-type"]).toBe(expected.headers["Content-Type"]);
    expect(Number(limited.headers["retry-after"])).toBeGreaterThanOrEqual(1);
    expect(JSON.parse(limited.text)).toEqual(expected.json);

    transport.failWith = new Error("down");
    expectParity("api-leads-503", await post("/api/leads/", LEAD));
  });
});
