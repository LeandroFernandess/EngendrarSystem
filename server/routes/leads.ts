/**
 * Services, IBGE localities, lead creation and the privacy policy.
 */
import type { Router } from "express";
import type { AppContext } from "../context.js";
import { getClientIp, hashIp } from "../clientIp.js";
import { buildLeadEmail } from "../emails/notifications.js";
import { jsonCreated, jsonError, parseJsonBody, sendJson } from "../http.js";
import { LocalitiesUnavailableError, UnknownStateError } from "../localities.js";
import { sendNotification } from "../mail.js";
import { SERVICES } from "../validation/choices.js";
import { validateLead } from "../validation/lead.js";
import { pyTruthy } from "../validation/python.js";
import { endpoint, tooManyRequests } from "./endpoint.js";

const SUCCESS_MESSAGE =
  "Recebemos sua solicitação e agradecemos o contato. " +
  "Retornaremos em breve no seu e-mail ou WhatsApp.";
const SEND_FAILED_MESSAGE =
  "Não conseguimos enviar sua solicitação agora. Tente de novo em alguns minutos " +
  "ou fale com a gente pelo WhatsApp.";

/** Registers the lead routes. */
export function leadRoutes(router: Router, ctx: AppContext): void {
  const { config } = ctx;

  endpoint(router, config, "/api/services/", { methods: ["GET"] }, (_req, res) => {
    sendJson(
      res,
      200,
      SERVICES.map(({ code, name, description }) => ({ code, name, description })),
    );
  });

  endpoint(router, config, "/api/localidades/ufs/", { methods: ["GET"] }, async (_req, res) => {
    sendJson(res, 200, await ctx.localities.states());
  });

  endpoint(
    router,
    config,
    "/api/localidades/ufs/:state/municipios/",
    { methods: ["GET"] },
    async (req, res) => {
      try {
        sendJson(res, 200, await ctx.localities.municipalities(String(req.params.state)));
      } catch (error) {
        if (error instanceof UnknownStateError) {
          return sendJson(res, 404, { error: "UF inválida." });
        }
        if (error instanceof LocalitiesUnavailableError) {
          return sendJson(res, 503, { error: "Lista de cidades indisponível no momento." });
        }
        throw error;
      }
    },
  );

  endpoint(router, config, "/api/leads/", { methods: ["POST"] }, async (req, res) => {
    const parsed = await parseJsonBody(req);
    if (parsed.error) return jsonError(res, parsed.error.status, parsed.error.message);

    const identity = hashIp(getClientIp(req), config.ipHashSalt);
    const decision = ctx.rateLimiter.hit("leads", identity, config.rateLimitLeads);
    if (!decision.allowed) return tooManyRequests(res, decision.retryAfter);

    if (pyTruthy(parsed.data.website)) return jsonCreated(res, SUCCESS_MESSAGE);

    const result = validateLead(parsed.data);
    if (!result.ok) return jsonError(res, 400, "Verifique os campos do formulário.", result.errors);

    const sent = await sendNotification(
      () => buildLeadEmail(result.data, ctx.now(), config),
      ctx.transport,
      config,
      ctx.logger,
    );
    if (!sent) return jsonError(res, 503, SEND_FAILED_MESSAGE);
    jsonCreated(res, SUCCESS_MESSAGE);
  });

  endpoint(router, config, "/api/privacy-policy/", { methods: ["GET"] }, async (_req, res) => {
    let html: string;
    try {
      html = await ctx.policy.html();
    } catch {
      return sendJson(res, 500, { error: "Política indisponível." });
    }
    res.set("Cache-Control", "public, max-age=300");
    sendJson(res, 200, { version: config.privacyPolicyVersion, html });
  });
}
