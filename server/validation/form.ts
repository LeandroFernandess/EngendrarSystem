/**
 * The subset of Django form semantics the two public forms used.
 *
 * Each field turns the raw JSON value into a clean value or a list of pt-BR
 * errors, with the same coercion, required check and length/choice validators
 * as `forms.CharField`, `ChoiceField`, `MultipleChoiceField` and
 * `BooleanField`. Errors are kept in field order, then the cross-field ones.
 */
import { isEmptyValue, pyLen, pyStr, pyStrip } from "./python.js";

export const REQUIRED = "Este campo é obrigatório.";

/** Raised by a field-specific clean step; the message goes to that field. */
export class FieldError extends Error {
  override name = "FieldError";
}

/** Collects the errors of one form, keyed by field, in insertion order. */
export class FormErrors {
  readonly fields: Record<string, string[]> = {};

  /** Adds one error message to a field. */
  add(field: string, message: string): void {
    (this.fields[field] ??= []).push(message);
  }

  /** Tells whether a field already has an error. */
  has(field: string): boolean {
    return field in this.fields;
  }

  get empty(): boolean {
    return Object.keys(this.fields).length === 0;
  }
}

export interface CharOptions {
  required: boolean;
  maxLength?: number;
  minLength?: number;
}

/** `forms.CharField`: str() the value, strip it, then check length and null bytes. */
export function cleanChar(raw: unknown, options: CharOptions): string | string[] {
  let value = "";
  if (!isEmptyValue(raw)) value = pyStrip(pyStr(raw));
  if (value === "") return options.required ? [REQUIRED] : "";
  const errors: string[] = [];
  const length = pyLen(value);
  if (options.minLength !== undefined && length < options.minLength) {
    errors.push(
      `Certifique-se de que o valor tenha no mínimo ${options.minLength} caracteres (ele possui ${length}).`,
    );
  }
  if (options.maxLength !== undefined && length > options.maxLength) {
    errors.push(
      `Certifique-se de que o valor tenha no máximo ${options.maxLength} caracteres (ele possui ${length}).`,
    );
  }
  if (value.includes("\x00")) errors.push("Caracteres nulos não são permitidos.");
  return errors.length > 0 ? errors : value;
}

const invalidChoice = (value: string) =>
  `Faça uma escolha válida. ${value} não é uma das escolhas disponíveis.`;

/** `forms.ChoiceField`: the value, as a string, must be one of the codes. */
export function cleanChoice(
  raw: unknown,
  codes: readonly string[],
  required: boolean,
): string | string[] {
  const value = isEmptyValue(raw) ? "" : pyStr(raw);
  if (value === "") return required ? [REQUIRED] : "";
  return codes.includes(value) ? value : [invalidChoice(value)];
}

/** `forms.MultipleChoiceField` (optional): a list whose items are all valid codes. */
export function cleanMultipleChoice(raw: unknown, codes: readonly string[]): string[] | string[][] {
  if (raw === null || raw === undefined || raw === false || raw === 0 || raw === "") return [];
  if (!Array.isArray(raw)) {
    if (typeof raw === "object" && Object.keys(raw).length === 0) return [];
    return [["Informe uma lista de valores."]];
  }
  const values = raw.map((item) => pyStr(item));
  const invalid = values.find((value) => !codes.includes(value));
  return invalid === undefined ? values : [[invalidChoice(invalid)]];
}

/** `forms.BooleanField(required=True)`: `"false"`/`"0"` are false, then Python truthiness. */
export function cleanRequiredBoolean(raw: unknown): true | string[] {
  let value: boolean;
  if (typeof raw === "string" && ["false", "0"].includes(raw.toLowerCase())) value = false;
  else if (raw === null || raw === undefined || raw === false || raw === 0 || raw === "")
    value = false;
  else if (Array.isArray(raw)) value = raw.length > 0;
  else if (typeof raw === "object") value = Object.keys(raw).length > 0;
  else value = true;
  return value ? true : [REQUIRED];
}
