/**
 * Legacy anchors from the static portfolio (RF-01): unknown in this SPA,
 * they are redirected on the client to the equivalent route.
 *
 * `#about`/`#services` point to the home page; Sprint 2 adds section ids
 * and can refine the mapping to deep anchors.
 */
export const LEGACY_HASH_ROUTES: Record<string, string> = {
  "#contact": "/seja-cliente",
  "#contato": "/seja-cliente",
  "#projects": "/projetos",
  "#projetos": "/projetos",
  "#about": "/",
  "#sobre": "/",
  "#services": "/",
  "#servicos": "/",
};

/** Maps a legacy portfolio anchor (case-insensitive) to its route, or null. */
export function routeFromLegacyHash(hash: string): string | null {
  return LEGACY_HASH_ROUTES[hash.toLowerCase()] ?? null;
}
