/**
 * Text helpers shared by the client-side form validation (RF-08, RF-10).
 */

// eslint-disable-next-line no-control-regex
const CONTROL_CHARS_RE = /[\x00-\x1f\x7f]/;

/** Checks whether the value has a control character (U+0000-U+001F or U+007F). */
export function hasControlChars(value: string): boolean {
  return CONTROL_CHARS_RE.test(value);
}
