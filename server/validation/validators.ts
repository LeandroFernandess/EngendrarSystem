/**
 * Field validators shared by the contact and lead forms.
 *
 * Ported 1:1 from the Django `base/validators.py`; the pt-BR messages are part
 * of the public contract.
 */
import { pyLen, pyStrip } from "./python.js";

export const CONTACT_MESSAGE_MAX = 500;
export const EMAIL_MAX_LENGTH = 254;
const PHONE_MIN_DIGITS = 10;
const PHONE_MAX_DIGITS = 11;

const CONTROL_CHARS_RE = /[\x00-\x1f\x7f]/;
const EMAIL_RE =
  /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$/;
const NON_DIGITS_RE = /\P{Nd}+/gu;

const DISPOSABLE_DOMAINS = new Set([
  "mailinator.com",
  "guerrillamail.com",
  "10minutemail.com",
  "tempon.email",
  "temp-mail.org",
  "throwawaymail.com",
  "yopmail.com",
  "getnada.com",
  "trashmail.com",
  "fakeinbox.com",
  "sharklasers.com",
  "maildrop.cc",
  "dispostable.com",
  "mintemail.com",
  "mailcatch.com",
  "spambog.com",
  "tempinbox.com",
  "example.com",
  "test.com",
  "domain.com",
  "seuemail.com",
]);

export type Check = { valid: true } | { valid: false; message: string };
const ok: Check = { valid: true };
const fail = (message: string): Check => ({ valid: false, message });

/** Checks for a control character, U+0000-U+001F or U+007F. */
export function hasControlChars(value: string): boolean {
  return CONTROL_CHARS_RE.test(value);
}

/** Keeps only the (Unicode decimal) digits of `value`, as Python's `\D` does. */
export function onlyDigits(value: string): string {
  return (value || "").replace(NON_DIGITS_RE, "");
}

/** Checks that the phone has 10 or 11 digits after normalization. */
export function validatePhoneDigits(value: string): Check {
  const digits = onlyDigits(value);
  if (!digits) return fail("Telefone é obrigatório.");
  const length = pyLen(digits);
  if (length >= PHONE_MIN_DIGITS && length <= PHONE_MAX_DIGITS) return ok;
  return fail("Telefone inválido. Use o formato (31) 9 1234-1234.");
}

/** Rejects disposable domains and `{local}.com` (portfolio rule). */
export function isDisposableEmail(email: string): boolean {
  const at = email.lastIndexOf("@");
  if (at < 0) return true;
  const domain = email.slice(at + 1).toLowerCase();
  if (!domain.includes(".")) return true;
  if (DISPOSABLE_DOMAINS.has(domain)) return true;
  const local = email.slice(0, at).toLowerCase();
  return domain === `${local}.com`;
}

/** Validates an e-mail: at most 254 characters, lowercase-normalized, not disposable. */
export function validateContactEmail(value: string): Check {
  const email = pyStrip(value || "").toLowerCase();
  if (!email || pyLen(email) > EMAIL_MAX_LENGTH || !EMAIL_RE.test(email)) {
    return fail("E-mail inválido.");
  }
  if (isDisposableEmail(email)) return fail("Por favor, use um provedor de e-mail válido.");
  return ok;
}

const CNPJ_LENGTH = 14;
const CNPJ_PUNCTUATION_RE = /[. /-]/g;
const CNPJ_BODY_RE = /^[0-9A-Z]{12}$/;
const DV1_WEIGHTS = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const DV2_WEIGHTS = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

/** Uppercases a CNPJ and strips `.`, `/`, `-` and spaces. */
export function normalizeCnpj(value: string): string {
  return (value || "").toUpperCase().replace(CNPJ_PUNCTUATION_RE, "");
}

/** Computes one check digit (module 11); a character counts as its code minus 48. */
function cnpjCheckDigit(body: string, weights: number[]): string {
  const chars = [...body];
  const total = chars.reduce(
    (sum, ch, index) => sum + ((ch.codePointAt(0) ?? 0) - 48) * (weights[index] ?? 0),
    0,
  );
  const remainder = ((total % 11) + 11) % 11;
  return remainder < 2 ? "0" : String(11 - remainder);
}

/**
 * Validates an alphanumeric CNPJ: 14 characters, body `[0-9A-Z]`, numeric
 * check digits; rejects a string of one repeated character.
 */
export function validateCnpjAlphanumeric(value: string): Check {
  const cnpj = normalizeCnpj(value);
  const chars = [...cnpj];
  if (chars.length !== CNPJ_LENGTH) return fail("CNPJ inválido.");
  if (new Set(chars).size === 1) return fail("CNPJ inválido.");
  const body = cnpj.slice(0, 12);
  const dv = cnpj.slice(12);
  if (!CNPJ_BODY_RE.test(body)) return fail("CNPJ inválido.");
  if (!/^\d+$/.test(dv)) return fail("CNPJ inválido.");
  const d1 = cnpjCheckDigit(body, DV1_WEIGHTS);
  const d2 = cnpjCheckDigit(body + d1, DV2_WEIGHTS);
  if (dv !== d1 + d2) return fail("CNPJ inválido.");
  return ok;
}
