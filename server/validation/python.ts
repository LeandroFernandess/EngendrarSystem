/**
 * The few Python semantics the form contract depends on.
 *
 * The validation messages and limits came from Django forms; reproducing how
 * Python strips, counts and stringifies a value keeps the same input getting
 * the same answer after the port.
 */

const PY_WHITESPACE =
  "\\t\\n\\v\\f\\r\\x1c-\\x20\\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000";
const STRIP_RE = new RegExp(`^[${PY_WHITESPACE}]+|[${PY_WHITESPACE}]+$`, "gu");

/** `str.strip()`: trims Python's whitespace set (which differs from `String.trim`). */
export function pyStrip(value: string): string {
  return value.replace(STRIP_RE, "");
}

/** `len(str)`: counts code points, not UTF-16 units. */
export function pyLen(value: string): number {
  return [...value].length;
}

/** Python truthiness of a decoded JSON value. */
export function pyTruthy(value: unknown): boolean {
  if (value === null || value === undefined || value === false) return false;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") return value.length > 0;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "object") return Object.keys(value).length > 0;
  return true;
}

/** `repr()` of a string, as Python prints it inside a list or a dict. */
function reprString(value: string): string {
  const quote = value.includes("'") && !value.includes('"') ? '"' : "'";
  let out = "";
  for (const ch of value) {
    if (ch === "\\") out += "\\\\";
    else if (ch === quote) out += `\\${quote}`;
    else if (ch === "\n") out += "\\n";
    else if (ch === "\r") out += "\\r";
    else if (ch === "\t") out += "\\t";
    else if (/[\x00-\x1f\x7f]/.test(ch))
      out += `\\x${ch.charCodeAt(0).toString(16).padStart(2, "0")}`;
    else out += ch;
  }
  return `${quote}${out}${quote}`;
}

/** `str()` of a decoded JSON value, as Django's `CharField.to_python` applies it. */
export function pyStr(value: unknown, nested = false): string {
  if (value === null || value === undefined) return "None";
  if (value === true) return "True";
  if (value === false) return "False";
  if (typeof value === "number") return String(value);
  if (typeof value === "string") return nested ? reprString(value) : value;
  if (Array.isArray(value)) return `[${value.map((item) => pyStr(item, true)).join(", ")}]`;
  const entries = Object.entries(value as Record<string, unknown>);
  return `{${entries.map(([key, item]) => `${reprString(key)}: ${pyStr(item, true)}`).join(", ")}}`;
}

/** Django's `EMPTY_VALUES`: `None`, `""`, `[]`, `()` and `{}`. */
export function isEmptyValue(value: unknown): boolean {
  if (value === null || value === undefined || value === "") return true;
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === "object") return Object.keys(value).length === 0;
  return false;
}
