/**
 * Client-side validation of the "Seja um cliente" form (RF-10) — mirrors
 * `leads/forms.py` exactly; the server stays the source of truth.
 */

import { isValidCnpj } from "./cnpj";
import { onlyDigits, validateContactEmail } from "./contactValidation";

export const LEGAL_NAME_MAX = 150;
export const TRADE_NAME_MAX = 150;
export const CONTACT_NAME_MAX = 120;
export const JOB_TITLE_MAX = 80;
export const CITY_MAX = 80;
export const SEGMENT_OTHER_MAX = 80;
export const DESCRIPTION_MAX = 2000;
export const DESCRIPTION_MIN = 20;

export interface LeadValues {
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
  privacy_consent: boolean;
}

const CONTACT_NAME_LETTER_RE = /[A-Za-zÀ-ÖØ-öø-ÿ]/;
const CITY_RE = /^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ' -]*$/;

// eslint-disable-next-line no-control-regex
const CONTROL_CHARS_RE = /[\x00-\x1f\x7f]/;

/**
 * Checks whether the value has a control character (U+0000-U+001F or U+007F).
 */
function hasControlChars(value: string): boolean {
  return CONTROL_CHARS_RE.test(value);
}

export type LeadErrors = Partial<Record<keyof LeadValues, string>>;

/** Validates every field and returns per-field error messages (empty = ok). */
export function validateLead(values: LeadValues): LeadErrors {
  const errors: LeadErrors = {};

  if (!isValidCnpj(values.cnpj)) {
    errors.cnpj = "CNPJ inválido.";
  }

  const legalName = values.legal_name.trim();
  if (
    legalName.length < 2 ||
    legalName.length > LEGAL_NAME_MAX ||
    hasControlChars(legalName)
  ) {
    errors.legal_name = "Informe a razão social da empresa.";
  }

  if (
    values.trade_name.trim().length > TRADE_NAME_MAX ||
    hasControlChars(values.trade_name)
  ) {
    errors.trade_name = "Nome fantasia inválido.";
  }

  const contactName = values.contact_name.trim();
  if (
    contactName.length < 2 ||
    contactName.length > CONTACT_NAME_MAX ||
    hasControlChars(contactName) ||
    !CONTACT_NAME_LETTER_RE.test(contactName)
  ) {
    errors.contact_name = "Informe o nome do responsável.";
  }

  if (
    values.job_title.length > JOB_TITLE_MAX ||
    hasControlChars(values.job_title)
  ) {
    errors.job_title = "Cargo inválido.";
  }

  {
    const [valid, message] = validateContactEmail(values.email);
    if (!valid) errors.email = message;
  }

  const digits = onlyDigits(values.phone);
  if (!digits) {
    errors.phone = "Telefone é obrigatório.";
  } else if (digits.length !== 10 && digits.length !== 11) {
    errors.phone = "Telefone inválido. Use o formato (31) 9 1234-1234.";
  } else if (!/^[1-9][1-9]/.test(digits)) {
    errors.phone = "DDD inválido.";
  } else if (digits.length === 11 && digits[2] !== "9") {
    errors.phone = "Telefone celular inválido (o 3º dígito deve ser 9).";
  }

  if (!values.state) {
    errors.state = "Selecione a UF.";
  }

  const city = values.city.trim();
  if (city.length < 2 || city.length > CITY_MAX || !CITY_RE.test(city)) {
    errors.city = "Informe uma cidade válida.";
  }

  if (!values.segment) {
    errors.segment = "Selecione o segmento.";
  }

  const segmentOther = values.segment_other.trim();
  if (
    values.segment === "other" &&
    (segmentOther.length < 2 ||
      segmentOther.length > SEGMENT_OTHER_MAX ||
      hasControlChars(segmentOther))
  ) {
    errors.segment_other = "Descreva o segmento da empresa.";
  }

  if (values.services.length === 0) {
    errors.services = "Selecione ao menos um serviço de interesse.";
  }

  if (!values.demand_type) {
    errors.demand_type = "Selecione o tipo de demanda.";
  }

  if (!values.desired_deadline) {
    errors.desired_deadline = "Selecione o prazo desejado.";
  }

  const description = values.description.trim();
  if (
    description.length < DESCRIPTION_MIN ||
    description.length > DESCRIPTION_MAX ||
    hasControlChars(description)
  ) {
    errors.description = `Descrição inválida (${DESCRIPTION_MIN} a ${DESCRIPTION_MAX} caracteres).`;
  }

  if (!values.privacy_consent) {
    errors.privacy_consent =
      "É necessário concordar com a Política de Privacidade.";
  }

  return errors;
}

/** Requires a description of two or more characters for the "Outro" segment. */
export function validateSegmentOtherRequired(values: LeadValues): boolean {
  return values.segment !== "other" || values.segment_other.trim().length >= 2;
}
