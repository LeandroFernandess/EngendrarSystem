/**
 * Motion helpers for programmatic (WAAPI) animations. Curves come from the
 * `--ease-*` tokens in tokens.css; the CSS reduced-motion rule does not reach
 * WAAPI, so every caller must check `prefersReducedMotion()` (PRD: everything
 * off with `prefers-reduced-motion: reduce`).
 */

const FALLBACK_EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";

/**
 * Checks whether the visitor asked for reduced motion (false outside the
 * browser).
 */
export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** Reads the `--ease-out` token as a timing function, with a fallback curve. */
export function easeOut(): string {
  if (typeof document === "undefined") return FALLBACK_EASE_OUT;
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue("--ease-out")
    .trim();
  return value || FALLBACK_EASE_OUT;
}

/** Runs a WAAPI animation when allowed; resolves when it ends (or at once). */
export function animate(
  element: Element | null | undefined,
  keyframes: Keyframe[],
  options: KeyframeAnimationOptions,
): Promise<void> {
  if (
    !element ||
    typeof element.animate !== "function" ||
    prefersReducedMotion()
  ) {
    return Promise.resolve();
  }
  const animation = element.animate(keyframes, {
    easing: easeOut(),
    ...options,
  });
  return animation.finished.then(
    () => undefined,
    () => undefined,
  );
}
