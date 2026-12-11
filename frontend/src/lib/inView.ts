/** Share of a scene (or of the screen, for a taller one) that must show. */
export const VISIBLE_RATIO = 0.5;

/** Thresholds that make the observer report a scene taller than the screen. */
export const VISIBLE_THRESHOLDS = [0, 0.1, 0.25, VISIBLE_RATIO, 0.75, 1];

/**
 * Tells whether an observer report counts as "the scene is on screen": at
 * least half of it shows, or it shows over half of the screen when it is
 * taller than the screen (RF-03, RF-15 autoplay).
 *
 * @param entries - The entries of an IntersectionObserver callback.
 * @returns True when some entry shows enough of the scene.
 */
export function mostlyVisible(
  entries: readonly Partial<IntersectionObserverEntry>[],
): boolean {
  return entries.some(
    (entry) =>
      (entry.intersectionRatio ?? 0) >= VISIBLE_RATIO ||
      (entry.rootBounds != null &&
        entry.intersectionRect != null &&
        entry.intersectionRect.height >=
          entry.rootBounds.height * VISIBLE_RATIO),
  );
}
