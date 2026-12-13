/** One art-directed crop of the hero photo, as the shell describes it. */
export interface HeroCrop {
  name: string;
  media: string;
  sizes: string;
  avif: string;
  webp: string;
}

/** Hero photo data the Django shell embeds in `#hero-images` (D-17). */
export interface HeroData {
  crops: HeroCrop[];
  src: string;
  width: number;
  height: number;
}

/**
 * Reads the hero data from the JSON block of the shell.
 *
 * @returns The data, or null when the shell has no hero (the variants were
 * not generated). Every route embeds it, so "Início" reached without a
 * reload still has its photo.
 */
export function readHeroData(): HeroData | null {
  const text = document.getElementById("hero-images")?.textContent;
  if (!text) return null;
  try {
    return JSON.parse(text) as HeroData;
  } catch {
    return null;
  }
}
