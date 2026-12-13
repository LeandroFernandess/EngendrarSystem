/**
 * Contract of `POST /api/leads/` (the "Seja um cliente" form).
 *
 * Port of the Django `LeadForm`: every field, choice and cross-field rule, with
 * the pt-BR messages that the front-end validation (`lib/leadValidation.ts`)
 * mirrors.
 */
import {
  cleanChar,
  cleanChoice,
  cleanMultipleChoice,
  cleanRequiredBoolean,
  FormErrors,
} from "./form.js";
import { pyLen, pyStrip } from "./python.js";
import {
  codesOf,
  DEMAND_TYPE,
  DESIRED_DEADLINE,
  REFERRAL_SOURCE,
  SEGMENT,
  SERVICES,
  UF,
} from "./choices.js";
import type { FormResult } from "./contact.js";
import {
  hasControlChars,
  normalizeCnpj,
  onlyDigits,
  validateCnpjAlphanumeric,
  validateContactEmail,
  validatePhoneDigits,
} from "./validators.js";

const CONTACT_NAME_LETTER_RE = /[A-Za-zÀ-ÖØ-öø-ÿ]/;
const CITY_RE = /^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ' -]*$/;
const PHONE_DDD_RE = /^[1-9][1-9]/;

export interface LeadData {
  cnpj: string;
  legal_name: string;
  trade_name: string;
  contact_name: string;
  job_title: string;
  email: string;
  phone: string;
  city: string;
  state: string;
  segment: string;
  segment_other: string;
  services: string[];
  demand_type: string;
  desired_deadline: string;
  description: string;
  referral_source: string;
}

type Cleaner = (value: string) => string;

/**
 * Validates the lead payload.
 *
 * Fields run in declaration order (base field checks, then the field's own
 * rule); the cross-field rules run last, as in `Form.clean()`.
 */
export function validateLead(input: Record<string, unknown>): FormResult<LeadData> {
  const errors = new FormErrors();
  const cleaned: Record<string, unknown> = {};

  const char = (
    name: string,
    options: { required: boolean; maxLength?: number; minLength?: number },
    rule?: Cleaner,
  ) => {
    const value = cleanChar(input[name], options);
    if (Array.isArray(value)) {
      value.forEach((message) => errors.add(name, message));
      return;
    }
    if (!rule) {
      cleaned[name] = value;
      return;
    }
    try {
      cleaned[name] = rule(value);
    } catch (error) {
      errors.add(name, (error as Error).message);
    }
  };
  const choice = (name: string, codes: string[], required: boolean) => {
    const value = cleanChoice(input[name], codes, required);
    if (Array.isArray(value)) value.forEach((message) => errors.add(name, message));
    else cleaned[name] = value;
  };
  const reject = (message: string): never => {
    throw new Error(message);
  };

  char("cnpj", { required: true, maxLength: 18 }, (value) =>
    validateCnpjAlphanumeric(value).valid ? normalizeCnpj(value) : reject("CNPJ inválido."),
  );
  char("legal_name", { required: true, maxLength: 150 }, (value) => {
    const name = pyStrip(value);
    return pyLen(name) < 2 || hasControlChars(name)
      ? reject("Informe a razão social da empresa.")
      : name;
  });
  char("trade_name", { required: false, maxLength: 150 }, (value) =>
    hasControlChars(pyStrip(value)) ? reject("Nome fantasia inválido.") : pyStrip(value),
  );
  char("contact_name", { required: true, maxLength: 120 }, (value) => {
    const name = pyStrip(value);
    return pyLen(name) < 2 || hasControlChars(name) || !CONTACT_NAME_LETTER_RE.test(name)
      ? reject("Informe o nome do responsável.")
      : name;
  });
  char("job_title", { required: false, maxLength: 80 }, (value) =>
    hasControlChars(pyStrip(value)) ? reject("Cargo inválido.") : pyStrip(value),
  );
  char("email", { required: true, maxLength: 254 }, (value) => {
    const check = validateContactEmail(value);
    return check.valid ? pyStrip(value).toLowerCase() : reject(check.message);
  });
  char("phone", { required: true, maxLength: 20 }, (value) => {
    const digits = onlyDigits(value);
    const check = validatePhoneDigits(digits);
    if (!check.valid) reject(check.message);
    if (!PHONE_DDD_RE.test(digits)) reject("DDD inválido.");
    if (pyLen(digits) === 11 && [...digits][2] !== "9") {
      reject("Telefone celular inválido (o 3º dígito deve ser 9).");
    }
    return digits;
  });
  char("city", { required: true, maxLength: 80 }, (value) => {
    const city = pyStrip(value);
    const length = pyLen(city);
    return length < 2 || length > 80 || !CITY_RE.test(city)
      ? reject("Informe uma cidade válida.")
      : city;
  });
  choice("state", codesOf(UF), true);
  choice("segment", codesOf(SEGMENT), true);
  char("segment_other", { required: false, maxLength: 80 }, (value) =>
    hasControlChars(pyStrip(value)) ? reject("Segmento inválido.") : pyStrip(value),
  );

  const services = cleanMultipleChoice(
    input.services,
    SERVICES.map((service) => service.code),
  );
  if (services.length === 1 && Array.isArray(services[0])) {
    errors.add("services", services[0][0] ?? "");
  } else if (services.length === 0) {
    errors.add("services", "Selecione ao menos um serviço de interesse.");
  } else {
    cleaned.services = services;
  }

  choice("demand_type", codesOf(DEMAND_TYPE), true);
  choice("desired_deadline", codesOf(DESIRED_DEADLINE), true);
  char("description", { required: true, minLength: 20, maxLength: 2000 });
  choice("referral_source", codesOf(REFERRAL_SOURCE), false);

  const consent = cleanRequiredBoolean(input.privacy_consent);
  if (Array.isArray(consent)) consent.forEach((message) => errors.add("privacy_consent", message));
  else cleaned.privacy_consent = consent;

  const website = cleanChar(input.website, { required: false });
  if (Array.isArray(website)) website.forEach((message) => errors.add("website", message));

  const segmentOther = typeof cleaned.segment_other === "string" ? cleaned.segment_other : "";
  if (cleaned.segment === "other" && pyLen(segmentOther) < 2) {
    errors.add("segment_other", "Descreva o segmento da empresa.");
  }
  if (!cleaned.privacy_consent) {
    errors.add("privacy_consent", "É necessário concordar com a Política de Privacidade.");
  }

  if (!errors.empty) return { ok: false, errors: errors.fields };
  return {
    ok: true,
    data: {
      cnpj: cleaned.cnpj as string,
      legal_name: cleaned.legal_name as string,
      trade_name: (cleaned.trade_name as string | undefined) ?? "",
      contact_name: cleaned.contact_name as string,
      job_title: (cleaned.job_title as string | undefined) ?? "",
      email: cleaned.email as string,
      phone: cleaned.phone as string,
      city: cleaned.city as string,
      state: cleaned.state as string,
      segment: cleaned.segment as string,
      segment_other: segmentOther,
      services: cleaned.services as string[],
      demand_type: cleaned.demand_type as string,
      desired_deadline: cleaned.desired_deadline as string,
      description: cleaned.description as string,
      referral_source: (cleaned.referral_source as string | undefined) ?? "",
    },
  };
}
