/**
 * Alphanumeric CNPJ (IN RFB nº 2.229/2024, RF-10) — mirrors
 * `base.validators.validate_cnpj_alphanumeric` exactly.
 */

const CNPJ_MASK_CHARS = /[. /-]/g;
const CNPJ_LENGTH = 14;
const DV1_WEIGHTS = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const DV2_WEIGHTS = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

/** Uppercases a CNPJ and strips `.`, `/`, `-` and spaces (RF-10). */
export function normalizeCnpj(value: string): string {
  return (value || "").toUpperCase().replace(CNPJ_MASK_CHARS, "");
}

/** Applies the progressive `AA.AAA.AAA/AAAA-DV` mask while typing (RF-10). */
export function maskCnpj(value: string): string {
  const chars = normalizeCnpj(value).slice(0, CNPJ_LENGTH);
  const parts = [
    chars.slice(0, 2),
    chars.slice(2, 5),
    chars.slice(5, 8),
    chars.slice(8, 12),
    chars.slice(12, 14),
  ];
  let masked = parts[0];
  if (parts[0].length === 2) masked += ".";
  if (parts[1]) masked += parts[1];
  if (parts[1].length === 3) masked += ".";
  if (parts[2]) masked += parts[2];
  if (parts[2].length === 3) masked += "/";
  if (parts[3]) masked += parts[3];
  if (parts[3].length === 4) masked += "-";
  if (parts[4]) masked += parts[4];
  return masked;
}

/**
 * Computes one CNPJ check digit (module 11) over `body` with the official
 * weights; each character counts as its ASCII code minus 48.
 */
function checkDigit(body: string, weights: readonly number[]): string {
  let value = 0;
  for (let i = 0; i < weights.length; i += 1) {
    value += (body.charCodeAt(i) - 48) * weights[i];
  }
  const remainder = value % 11;
  return remainder < 2 ? "0" : String(11 - remainder);
}

/**
 * Validates the alphanumeric CNPJ: 14 characters, positions 1-12 in
 * `[0-9A-Z]`, DVs numeric, no all-same strings, module 11 check digits.
 */
export function isValidCnpj(value: string): boolean {
  const cnpj = normalizeCnpj(value);
  if (cnpj.length !== CNPJ_LENGTH) return false;
  if (new Set(cnpj).size === 1) return false;
  const body = cnpj.slice(0, 12);
  const dv = cnpj.slice(12);
  if (!/^[0-9A-Z]{12}$/.test(body)) return false;
  if (!/^\d{2}$/.test(dv)) return false;
  const d1 = checkDigit(body, DV1_WEIGHTS);
  const d2 = checkDigit(body + d1, DV2_WEIGHTS);
  return dv === d1 + d2;
}
