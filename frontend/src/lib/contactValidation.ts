/**
 * Shared e-mail and phone helpers for the lead form . The
 * server (`server/validation/contact.ts`, `server/validation/lead.ts`) stays
 * the source of truth.
 */

/** Keeps only the digits, the same normalization the server applies. */
export function onlyDigits(value: string): string {
  return (value || "").replace(/\D+/g, "");
}

/**
 * Applies the progressive Brazilian phone mask: `(31) 9 1234-1234`.
 * Ported 1:1 from the portfolio `assets/js/shared/phone.js`.
 */
export function maskPhone(value: string): string {
  const digits = onlyDigits(value).slice(0, 11);
  const len = digits.length;
  if (len === 0) return "";
  if (len <= 2) return `(${digits}`;
  const ddd = digits.slice(0, 2);
  const rest = digits.slice(2);
  if (len <= 6) return `(${ddd}) ${rest}`;
  if (len <= 10) return `(${ddd}) ${rest.slice(0, 4)}-${rest.slice(4)}`;
  return `(${ddd}) ${rest.slice(0, 1)} ${rest.slice(1, 5)}-${rest.slice(5)}`;
}

export const EMAIL_RE =
  /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$/;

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

/**
 * Checks an e-mail: format, 254-char cap and disposable rejection. Returns
 * `[ok, message]` like the server's `validate_contact_email`.
 */
export function validateContactEmail(value: string): [boolean, string] {
  const email = (value || "").trim().toLowerCase();
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    return [false, "E-mail inválido."];
  }
  const at = email.lastIndexOf("@");
  if (at > 0) {
    const domain = email.slice(at + 1);
    if (DISPOSABLE_DOMAINS.has(domain)) {
      return [false, "Por favor, use um provedor de e-mail válido."];
    }
    const local = email.slice(0, at);
    if (domain === `${local}.com`) {
      return [false, "Por favor, use um provedor de e-mail válido."];
    }
  }
  return [true, ""];
}
