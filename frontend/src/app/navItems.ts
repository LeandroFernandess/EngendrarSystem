/**
 * Main navigation, in this order (RF-01). "Contato" left the navigation on
 * 2026-12-08: "Seja um cliente" is the single contact path.
 */
export const NAV_ITEMS = [
  { to: "/", label: "Sobre" },
  { to: "/projetos", label: "Projetos" },
  { to: "/central-tecnica", label: "Central técnica" },
  { to: "/seja-cliente", label: "Seja um cliente" },
] as const;
