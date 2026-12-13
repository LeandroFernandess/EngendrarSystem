import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase";

gsap.registerPlugin(CustomEase);
gsap.ticker.lagSmoothing(0);

/**
 * GSAP helpers (D-16). Durations and curves are read from the `--duration-*`
 * and `--ease-*` tokens in tokens.css, so the TypeScript never restates a
 * design value. The fallbacks only serve where no stylesheet is loaded (unit
 * tests); colors never pass through here, they stay in the CSS.
 */

/** Media query of devices with a precise hover (mouse, trackpad). */
export const HOVER_QUERY = "(hover: hover) and (pointer: fine)";

/** Media query of visitors who did not ask for reduced motion. */
export const MOTION_QUERY = "(prefers-reduced-motion: no-preference)";

const DURATION_FALLBACK_MS = {
  "--duration-press": 160,
  "--duration-hover-in": 350,
  "--duration-hover-out": 250,
  "--duration-route-out": 240,
  "--duration-route-in": 560,
  "--duration-scene-step": 2400,
  "--duration-scene-part-in": 450,
  "--duration-scene-part-out": 250,
  "--duration-scene-line": 700,
  "--duration-scene-badge": 200,
  "--duration-scene-pack": 900,
  "--duration-scene-hold": 1100,
  "--duration-assembly-step": 1500,
  "--duration-assembly-hold": 400,
  "--duration-modal-in": 320,
  "--duration-modal-out": 200,
  "--duration-tab": 240,
} as const;

const EASE_FALLBACK = {
  "--ease-out": "cubic-bezier(0.23, 1, 0.32, 1)",
  "--ease-in-out": "cubic-bezier(0.77, 0, 0.175, 1)",
} as const;

export type DurationToken = keyof typeof DURATION_FALLBACK_MS;
export type EaseToken = keyof typeof EASE_FALLBACK;

/**
 * Reads a design token from the root element.
 *
 * @param name - The custom property name, such as `--ease-out`.
 * @param fallback - The value when the stylesheet is not loaded.
 * @returns The trimmed token value.
 */
export function readToken(name: string, fallback: string): string {
  if (typeof document === "undefined") return fallback;
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  return value || fallback;
}

/**
 * Reads a duration token as seconds, the unit GSAP expects.
 *
 * @param token - The duration token.
 * @returns The duration in seconds.
 */
export function durationOf(token: DurationToken): number {
  const raw = readToken(token, `${DURATION_FALLBACK_MS[token]}ms`);
  const value = parseFloat(raw);
  if (Number.isNaN(value)) return DURATION_FALLBACK_MS[token] / 1000;
  return raw.endsWith("ms") ? value / 1000 : value;
}

/**
 * Registers the cubic-bezier curve of an `--ease-*` token as a GSAP ease.
 *
 * @param token - The ease token.
 * @returns The ease name, to use in a tween's `ease`.
 */
export function easeOf(token: EaseToken): string {
  const raw = readToken(token, EASE_FALLBACK[token]);
  const numbers = /cubic-bezier\(([^)]+)\)/.exec(raw)?.[1];
  const id = `engendrar${token}`;
  if (!numbers) return "power3.out";
  if (!CustomEase.get(id)) CustomEase.create(id, numbers);
  return id;
}

/** Reports whether the visitor asked for reduced motion (false off-browser). */
export function reducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}
