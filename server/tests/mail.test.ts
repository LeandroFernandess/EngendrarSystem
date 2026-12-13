import { describe, expect, it } from "vitest";
import { loadConfig } from "../config.js";
import { buildContactEmail, buildLeadEmail } from "../emails/notifications.js";
import {
  createTransport,
  formatPhoneForDisplay,
  MemoryTransport,
  notificationRecipients,
  sanitizeSubject,
  sendNotification,
  sentAtDisplay,
} from "../mail.js";
import { runMailTest } from "../scripts/mailTest.js";
import { validateLead } from "../validation/lead.js";
import type { LeadData } from "../validation/lead.js";
import { captureLogger, FIXED_NOW, TEST_ENV, VALID_LEAD } from "./helpers.js";

const config = loadConfig(TEST_ENV);
const CONTACT = {
  company: "Metalúrgica <b>&</b>",
  phone: "31912341234",
  email: "cliente@metalurgica.com.br",
  message: "Mensagem <script>alert(1)</script>",
};
const lead = (overrides: Record<string, unknown> = {}): LeadData => {
  const result = validateLead({ ...VALID_LEAD, ...overrides });
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return result.data;
};

describe("e-mail helpers", () => {
  it("neutralizes header injection in the subject and truncates to 120", () => {
    expect(sanitizeSubject("Novo\r\nBcc: x@y.com\tA\x00B")).toBe("Novo Bcc: x@y.com A B");
    expect([...sanitizeSubject("é".repeat(200))]).toHaveLength(120);
    const message = buildContactEmail(
      { ...CONTACT, company: "ACME\r\nBcc: a@b.com" },
      FIXED_NOW,
      config,
    );
    expect(message.subject).not.toMatch(/[\r\n]/);
  });

  it("formats the time in São Paulo and the phone", () => {
    expect(sentAtDisplay(FIXED_NOW, "America/Sao_Paulo")).toBe("13/12/2026 às 12:30");
    expect(formatPhoneForDisplay("31912341234")).toBe("(31) 9 1234-1234");
    expect(formatPhoneForDisplay("3132341234")).toBe("(31) 3234-1234");
  });

  it("puts the SMTP user first only when it is an address, without duplicates", () => {
    const withUser = loadConfig({
      ...TEST_ENV,
      EMAIL_HOST_USER: "caixa@engendrar.ind.br",
      NOTIFICATION_RECIPIENTS: "equipe@engendrar.ind.br,caixa@engendrar.ind.br",
    });
    expect(notificationRecipients(withUser)).toEqual([
      "caixa@engendrar.ind.br",
      "equipe@engendrar.ind.br",
    ]);
    const resend = loadConfig({ ...TEST_ENV, RESEND_API_KEY: "re_x" });
    expect(notificationRecipients(resend)).toEqual(["equipe@engendrar.ind.br"]);
  });

  it("escapes user content in the HTML and text bodies", () => {
    const message = buildContactEmail(CONTACT, FIXED_NOW, config);
    expect(message.html).toContain("Mensagem &lt;script&gt;alert(1)&lt;/script&gt;");
    expect(message.html).not.toContain("<script>");
    expect(message.text).toContain("Metalúrgica &lt;b&gt;&amp;&lt;/b&gt;");
    expect(message.replyTo).toEqual([CONTACT.email]);
  });

  it("carries every lead field, the policy stamp and the labels", () => {
    const message = buildLeadEmail(
      lead({ segment: "other", segment_other: "Automação", referral_source: "" }),
      FIXED_NOW,
      config,
    );
    for (const part of [
      "11.222.333/0001-81",
      "Metalúrgica São Paulo Ltda",
      "Ana Ferreira — Gerente de compras",
      "Contagem/MG",
      "Outro (Automação)",
      "Recorrente",
      "Até 30 dias",
      "Como conheceu: —",
      "versão 2026-12-v1.1",
    ]) {
      expect(message.text).toContain(part);
    }
    expect(message.html).toContain(
      "Desenvolvimento de projetos mecânicos, máquinas e dispositivos; Modelagem 3D",
    );
    expect(message.subject).toBe("Novo lead — Metalúrgica São Paulo Ltda");
  });
});

describe("sendNotification", () => {
  const build = () => buildContactEmail(CONTACT, FIXED_NOW, config);

  it("sends once and reports success", async () => {
    const transport = new MemoryTransport();
    expect(await sendNotification(build, transport, config, captureLogger().logger)).toBe(true);
    expect(transport.outbox).toHaveLength(1);
  });

  it("fails without recipients, logging an error", async () => {
    const empty = loadConfig({ ...TEST_ENV, NOTIFICATION_RECIPIENTS: "" });
    const { logger, lines } = captureLogger();
    const message = () => buildContactEmail(CONTACT, FIXED_NOW, empty);
    expect(await sendNotification(message, new MemoryTransport(), empty, logger)).toBe(false);
    expect(lines.at(-1)).toEqual({
      level: "error",
      message: "Notification e-mail not sent: no recipients configured",
    });
  });

  it("logs only the error class when the provider refuses, never personal data", async () => {
    const transport = new MemoryTransport();
    class SMTPRecipientsRefused extends Error {}
    transport.failWith = new SMTPRecipientsRefused(`550 ${CONTACT.email} refused`);
    const { logger, lines } = captureLogger();
    expect(await sendNotification(build, transport, config, logger)).toBe(false);
    const text = lines.map((line) => line.message).join("\n");
    expect(text).toBe(
      "Notification e-mail backend memory does not deliver; using it for development or tests\nNotification e-mail failed: SMTPRecipientsRefused",
    );
    expect(text).not.toContain(CONTACT.email);
  });

  it("fails closed in production with a non-delivering backend", async () => {
    const production = loadConfig({
      ...TEST_ENV,
      ALLOW_NON_DELIVERING_BACKEND: "false",
      EMAIL_BACKEND: "console",
    });
    const { logger, lines } = captureLogger();
    const transport = createTransport(production, logger);
    expect(await sendNotification(build, transport, production, logger)).toBe(false);
    expect(lines).toEqual([
      { level: "error", message: "Notification e-mail not sent: backend console does not deliver" },
    ]);
  });

  it("uses an SMTP transport that delivers by default", () => {
    expect(
      createTransport(loadConfig({ ...TEST_ENV, EMAIL_BACKEND: "smtp", RESEND_API_KEY: "re_x" }))
        .delivers,
    ).toBe(true);
    expect(createTransport(loadConfig({ ...TEST_ENV, EMAIL_BACKEND: "dummy" })).delivers).toBe(
      false,
    );
  });
});

describe("npm run mail:test", () => {
  const run = async (args: string[], transport = new MemoryTransport(), env = TEST_ENV) => {
    const lines: string[] = [];
    const code = await runMailTest(args, loadConfig(env), transport, (line) => lines.push(line));
    return { code, lines, transport };
  };

  it("sends one probe to the given recipient", async () => {
    const { code, lines, transport } = await run(["destino@engendrar.ind.br"]);
    expect(code).toBe(0);
    expect(transport.outbox[0]!.to).toEqual(["destino@engendrar.ind.br"]);
    expect(lines.at(-1)).toBe("E-mail de teste entregue ao backend para destino@engendrar.ind.br.");
  });

  it("requires a valid recipient", async () => {
    expect((await run([])).code).toBe(2);
    expect((await run(["nao-e-email"])).code).toBe(2);
  });

  it("fails without leaking the key even when the provider echoes it", async () => {
    const transport = new MemoryTransport();
    transport.failWith = new Error("535 Invalid API key re_super_secret");
    const { code, lines } = await run(["destino@engendrar.ind.br"], transport, {
      ...TEST_ENV,
      RESEND_API_KEY: "re_super_secret",
    });
    expect(code).toBe(1);
    expect(lines.join("\n")).not.toContain("re_super_secret");
    expect(lines.at(-1)).toBe("Falha ao enviar: 535 Invalid API key ***");
  });
});
