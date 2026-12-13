/**
 * Contact and lead notification e-mails (text + HTML).
 *
 * Port of the Django templates `contacts/emails/contact_message.*` and
 * `leads/emails/lead_message.*`: same texts, same inline CSS, and the same
 * escaping (Django autoescaped both the HTML and the text bodies).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { PATHS } from "../paths.js";
import { escapeHtml as e } from "../mail.js";

/** Reads one stylesheet of the e-mails, as the templates included it. */
function css(name: string): string {
  return readFileSync(path.join(PATHS.emailCss, name), "utf8");
}

const NOTIFICATION_CSS = css("notification.css");
const LEAD_CSS = css("lead.css");

export interface ContactContext {
  company: string;
  email: string;
  message: string;
  phoneDisplay: string;
  sentAt: string;
}

/** Text body of a contact e-mail. */
export function contactText(c: ContactContext): string {
  return `Novo contato — Engendrar Soluções Mecânicas

Recebido em ${e(c.sentAt)} (horário de São Paulo).

Empresa / Pessoa física: ${e(c.company)}
E-mail: ${e(c.email)}
Telefone: ${e(c.phoneDisplay)}

Mensagem:
${e(c.message)}

---
Este e-mail é o único registro da mensagem: o site não guarda os dados.
`;
}

/** HTML body of a contact e-mail. */
export function contactHtml(c: ContactContext): string {
  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Novo contato — Engendrar</title>
    <style>
${NOTIFICATION_CSS}
    </style>
  </head>
  <body>
    <div class="card">
      <h1 class="title">Novo contato — Engendrar</h1>
      <table class="table">
        <tr><td class="label">Empresa / Pessoa física</td><td class="value">${e(c.company)}</td></tr>
        <tr><td class="label">E-mail</td><td class="value">${e(c.email)}</td></tr>
        <tr><td class="label">Telefone</td><td class="value">${e(c.phoneDisplay)}</td></tr>
        <tr><td class="label">Recebido em</td><td class="value">${e(c.sentAt)}</td></tr>
      </table>
      <h2 class="section-title">Mensagem</h2>
      <div class="message">${e(c.message)}</div>
    </div>
    <p class="footer">Este e-mail é o único registro da mensagem: o site não guarda os dados.</p>
  </body>
</html>
`;
}

export interface LeadContext {
  cnpjDisplay: string;
  legalName: string;
  tradeName: string;
  contactName: string;
  jobTitle: string;
  email: string;
  phoneDisplay: string;
  city: string;
  state: string;
  segment: string;
  segmentOther: string;
  services: string[];
  demandType: string;
  desiredDeadline: string;
  referralSource: string;
  description: string;
  sentAt: string;
  policyVersion: string;
}

/** `value|default:"—"`. */
const orDash = (value: string) => (value ? e(value) : "—");
const responsible = (l: LeadContext) =>
  `${e(l.contactName)}${l.jobTitle ? ` — ${e(l.jobTitle)}` : ""}`;
const segment = (l: LeadContext) =>
  `${e(l.segment)}${l.segmentOther ? ` (${e(l.segmentOther)})` : ""}`;

/** Text body of a lead e-mail. */
export function leadText(l: LeadContext): string {
  const services =
    l.services.length > 0
      ? l.services.map((service) => `- ${e(service)}\n`).join("")
      : "- (nenhum)\n";
  return `Novo lead — Engendrar Soluções Mecânicas

Recebido em ${e(l.sentAt)} (horário de São Paulo).

CNPJ: ${e(l.cnpjDisplay)}
Razão social: ${e(l.legalName)}
Nome fantasia: ${orDash(l.tradeName)}
Responsável: ${responsible(l)}
E-mail: ${e(l.email)}
Telefone: ${e(l.phoneDisplay)}
Cidade/UF: ${e(l.city)}/${e(l.state)}
Segmento: ${segment(l)}
Serviços de interesse:
${services}
Tipo de demanda: ${e(l.demandType)}
Prazo desejado: ${e(l.desiredDeadline)}
Como conheceu: ${orDash(l.referralSource)}

Descrição:
${e(l.description)}

---
Consentimento com a Política de Privacidade (versão ${e(l.policyVersion)}) em ${e(l.sentAt)}.
Este e-mail é o único registro do lead: o site não guarda os dados.
`;
}

/** HTML body of a lead e-mail. */
export function leadHtml(l: LeadContext): string {
  const services = l.services.length > 0 ? l.services.map(e).join("; ") : "—";
  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Novo lead — Engendrar</title>
    <style>
${NOTIFICATION_CSS}
${LEAD_CSS}
    </style>
  </head>
  <body>
    <div class="card">
      <h1 class="title">Novo lead — Engendrar</h1>
      <table class="table">
        <tr><td class="label">CNPJ</td><td class="value">${e(l.cnpjDisplay)}</td></tr>
        <tr><td class="label">Razão social</td><td class="value">${e(l.legalName)}</td></tr>
        <tr><td class="label">Nome fantasia</td><td class="value">${orDash(l.tradeName)}</td></tr>
        <tr><td class="label">Responsável</td><td class="value">${responsible(l)}</td></tr>
        <tr><td class="label">E-mail</td><td class="value">${e(l.email)}</td></tr>
        <tr><td class="label">Telefone</td><td class="value">${e(l.phoneDisplay)}</td></tr>
        <tr><td class="label">Cidade/UF</td><td class="value">${e(l.city)}/${e(l.state)}</td></tr>
        <tr><td class="label">Segmento</td><td class="value">${segment(l)}</td></tr>
        <tr><td class="label">Serviços de interesse</td><td class="value">${services}</td></tr>
        <tr><td class="label">Tipo de demanda</td><td class="value">${e(l.demandType)}</td></tr>
        <tr><td class="label">Prazo desejado</td><td class="value">${e(l.desiredDeadline)}</td></tr>
        <tr><td class="label">Como conheceu</td><td class="value">${orDash(l.referralSource)}</td></tr>
        <tr><td class="label">Recebido em</td><td class="value">${e(l.sentAt)}</td></tr>
      </table>
      <h2 class="section-title">Descrição</h2>
      <div class="message">${e(l.description)}</div>
    </div>
    <p class="footer">Consentimento com a Política de Privacidade (versão ${e(l.policyVersion)}) em ${e(l.sentAt)}. Este e-mail é o único registro do lead: o site não guarda os dados.</p>
  </body>
</html>
`;
}
