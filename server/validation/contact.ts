/**
 * Contract of `POST /api/contact/`: the server is the source of truth.
 *
 * Port of the Django `ContactForm`. The public page is `/seja-cliente`;
 * `/contato` redirects there. This endpoint remains for embedded forms and
 * keeps the same rules.
 */
import { cleanChar, FormErrors } from "./form.js";
import { pyLen, pyStrip } from "./python.js";
import {
  CONTACT_MESSAGE_MAX,
  hasControlChars,
  onlyDigits,
  validateContactEmail,
  validatePhoneDigits,
} from "./validators.js";

export interface ContactData {
  company: string;
  phone: string;
  email: string;
  message: string;
}

export type FormResult<T> = { ok: true; data: T } | { ok: false; errors: Record<string, string[]> };

/** Validates the contact payload and returns the cleaned data or the field errors. */
export function validateContact(input: Record<string, unknown>): FormResult<ContactData> {
  const errors = new FormErrors();
  const data: Partial<ContactData> = {};

  const company = cleanChar(input.company, { required: true, maxLength: 120 });
  if (Array.isArray(company)) company.forEach((m) => errors.add("company", m));
  else if (pyLen(company) < 2 || hasControlChars(company)) {
    errors.add("company", "Informe uma empresa ou nome válido.");
  } else data.company = company;

  const phone = cleanChar(input.phone, { required: true, maxLength: 20 });
  if (Array.isArray(phone)) phone.forEach((m) => errors.add("phone", m));
  else {
    const digits = onlyDigits(phone);
    const check = validatePhoneDigits(digits);
    if (!check.valid) errors.add("phone", check.message);
    else data.phone = digits;
  }

  const email = cleanChar(input.email, { required: true, maxLength: 254 });
  if (Array.isArray(email)) email.forEach((m) => errors.add("email", m));
  else {
    const check = validateContactEmail(email);
    if (!check.valid) errors.add("email", check.message);
    else data.email = pyStrip(email).toLowerCase();
  }

  const message = cleanChar(input.message, {
    required: true,
    minLength: 5,
    maxLength: CONTACT_MESSAGE_MAX,
  });
  if (Array.isArray(message)) message.forEach((m) => errors.add("message", m));
  else data.message = message;

  const website = cleanChar(input.website, { required: false });
  if (Array.isArray(website)) website.forEach((m) => errors.add("website", m));

  if (!errors.empty) return { ok: false, errors: errors.fields };
  return { ok: true, data: data as ContactData };
}
