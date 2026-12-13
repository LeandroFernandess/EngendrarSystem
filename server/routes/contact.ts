/**
 * `GET /api/csrf/`, `POST /api/contact/` and `GET|HEAD /api/whatsapp/`.
 *
 * Responses: 201 created, 400 field errors, 403 CSRF, 405 wrong method, 413
 * body above 16 KiB, 415 wrong content type, 429 rate limit with
 * `Retry-After`, 503 when the e-mail could not be sent. Nothing is stored: the
 * e-mail is the record. The honeypot answers the identical success without
 * sending anything, after counting toward the rate limit.
 */
import type { Router } from "express";
import type { AppContext } from "../context.js";
import { getClientIp, hashIp } from "../clientIp.js";
import { issueCsrfCookie } from "../csrf.js";
import { buildContactEmail } from "../emails/notifications.js";
import { jsonCreated, jsonError, NEVER_CACHE, parseJsonBody, sendJson } from "../http.js";
import { sendNotification } from "../mail.js";
import { validateContact } from "../validation/contact.js";
import { pyTruthy } from "../validation/python.js";
import { endpoint, tooManyRequests } from "./endpoint.js";

const SUCCESS_MESSAGE = "Mensagem enviada. Responderemos em breve.";
const SEND_FAILED_MESSAGE =
  "Não conseguimos enviar sua mensagem agora. Tente de novo em alguns minutos " +
  "ou fale com a gente pelo WhatsApp.";

const WHATSAPP_HOST = "https://wa.me";
const WHATSAPP_MIN_DIGITS = 10;
const WHATSAPP_MAX_DIGITS = 15;
export const WHATSAPP_MESSAGES: Record<string, string> = {
  geral: "Olá, gostaria de solicitar um orçamento!",
  contato: "Olá, gostaria de solicitar um orçamento!",
  "seja-cliente": "Olá! Quero ser cliente da Engendrar e gostaria de conversar sobre uma demanda.",
};

/** Python's `urllib.parse.quote` (safe `/`): keeps `A-Za-z0-9_.-~/`. */
function pythonQuote(text: string): string {
  return encodeURIComponent(text)
    .replace(/[!'()*]/g, (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`)
    .replaceAll("%2F", "/");
}

/** Registers the contact routes. */
export function contactRoutes(router: Router, ctx: AppContext): void {
  const { config } = ctx;

  endpoint(router, config, "/api/csrf/", { methods: ["GET"] }, (req, res) => {
    issueCsrfCookie(req, res, config);
    res.set("Cache-Control", NEVER_CACHE).set("Expires", new Date().toUTCString());
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.status(204).end();
  });

  endpoint(router, config, "/api/contact/", { methods: ["POST"] }, async (req, res) => {
    const parsed = await parseJsonBody(req);
    if (parsed.error) return jsonError(res, parsed.error.status, parsed.error.message);

    const identity = hashIp(getClientIp(req), config.ipHashSalt);
    const decision = ctx.rateLimiter.hit("contact", identity, config.rateLimitContact);
    if (!decision.allowed) return tooManyRequests(res, decision.retryAfter);

    if (pyTruthy(parsed.data.website)) return jsonCreated(res, SUCCESS_MESSAGE);

    const result = validateContact(parsed.data);
    if (!result.ok) return jsonError(res, 400, "Verifique os campos do formulário.", result.errors);

    const sent = await sendNotification(
      () => buildContactEmail(result.data, ctx.now(), config),
      ctx.transport,
      config,
      ctx.logger,
    );
    if (!sent) return jsonError(res, 503, SEND_FAILED_MESSAGE);
    jsonCreated(res, SUCCESS_MESSAGE);
  });

  endpoint(
    router,
    config,
    "/api/whatsapp/",
    { methods: ["GET", "HEAD"], csrfExempt: true },
    (req, res) => {
      const digits = config.whatsappNumber.replace(/\D+/g, "");
      if (digits.length < WHATSAPP_MIN_DIGITS || digits.length > WHATSAPP_MAX_DIGITS) {
        return sendJson(res, 500, { error: "Serviço temporariamente indisponível." });
      }
      const raw = req.query.origem;
      const origin = Array.isArray(raw)
        ? String(raw.at(-1))
        : typeof raw === "string"
          ? raw
          : "geral";
      const text = WHATSAPP_MESSAGES[origin] ?? WHATSAPP_MESSAGES.geral!;
      res
        .status(302)
        .set("Location", `${WHATSAPP_HOST}/${digits}?text=${pythonQuote(text)}`)
        .set("Cache-Control", "no-store");
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.end();
    },
  );
}
