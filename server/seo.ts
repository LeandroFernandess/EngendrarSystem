/**
 * Per-route SEO for the SPA shell, JSON-LD, sitemap and robots.txt (D-13).
 *
 * The server-rendered shell is the SEO source of truth (title, description,
 * canonical, Open Graph), so no metadata depends on client-side JavaScript.
 */

const BRAND = "Engendrar Soluções Mecânicas";

interface RouteMeta {
  title: string;
  description: string;
  noindex?: boolean;
}

export const ROUTES: Record<string, RouteMeta> = {
  "/": {
    title: `${BRAND} — Projetos que conectam ideias à fabricação`,
    description:
      "Apoio técnico externo em projeto mecânico, modelagem 3D e " +
      "documentação para fabricação, em Contagem/MG e região — sob " +
      "demanda pontual ou recorrente.",
  },
  "/projetos": {
    title: `Projetos mecânicos com visualização 3D — ${BRAND}`,
    description:
      "Conheça projetos mecânicos, conjuntos e estruturas já " +
      "desenvolvidos pela Engendrar, com modelos 3D interativos e " +
      "documentação para fabricação.",
  },
  "/seja-cliente": {
    title: `Seja um cliente — ${BRAND}`,
    description:
      "Envie sua demanda de projeto mecânico, modelagem 3D ou " +
      "documentação técnica. A Engendrar responde em até 1 dia útil.",
  },
  "/politica-de-privacidade": {
    title: `Política de Privacidade — ${BRAND}`,
    description:
      "Política de privacidade e proteção de dados pessoais (LGPD) da " +
      "Engendrar Soluções Mecânicas Ltda.",
  },
  "/404": {
    title: `Página não encontrada — ${BRAND}`,
    description: "O endereço acessado não existe ou foi movido.",
    noindex: true,
  },
};

export interface Seo {
  title: string;
  description: string;
  canonical: string;
  noindex: boolean;
  image: string;
  imageAlt: string;
}

/**
 * Builds the SEO of one shell route.
 *
 * @param route - Public route; a project detail is `/projetos/<slug>`.
 */
export function seoForRoute(siteUrl: string, route: string): Omit<Seo, "image" | "imageAlt"> {
  const key = !(route in ROUTES) && route.startsWith("/projetos/") ? "/projetos" : route;
  const meta = ROUTES[key] ?? ROUTES["/404"]!;
  return {
    title: meta.title,
    description: meta.description,
    canonical: `${siteUrl}${route}`,
    noindex: Boolean(meta.noindex),
  };
}

/**
 * Builds the LocalBusiness JSON-LD embedded in the shell.
 *
 * `<`, `>` and `&` are escaped so a misconfigured `SITE_URL` cannot close the
 * `<script>` element. Separators follow Python's `json.dumps` so the
 * document is byte-identical to the Django one.
 */
export function jsonLd(siteUrl: string): string {
  const data = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: "Engendrar Soluções Mecânicas",
    legalName: "Engendrar Soluções Mecânicas Ltda",
    taxID: "70.166.313/0001-08",
    url: siteUrl,
    email: "contato.engendrar@gmail.com",
    address: {
      "@type": "PostalAddress",
      addressLocality: "Cataguases",
      addressRegion: "MG",
      addressCountry: "BR",
    },
    areaServed: [
      { "@type": "City", name: "Contagem" },
      { "@type": "State", name: "Minas Gerais" },
    ],
  };
  return pythonJson(data)
    .replaceAll("<", "\\u003c")
    .replaceAll(">", "\\u003e")
    .replaceAll("&", "\\u0026");
}

/**
 * Serializes like Python's `json.dumps` defaults: `", "` and `": "` separators.
 *
 * @param asciiOnly - Escapes non-ASCII characters as `\uXXXX` (`ensure_ascii`).
 */
export function pythonJson(value: unknown, asciiOnly = false): string {
  const encode = (item: unknown): string => {
    if (Array.isArray(item)) return `[${item.map(encode).join(", ")}]`;
    if (item !== null && typeof item === "object") {
      const entries = Object.entries(item as Record<string, unknown>).map(
        ([key, inner]) => `${encode(key)}: ${encode(inner)}`,
      );
      return `{${entries.join(", ")}}`;
    }
    const text = JSON.stringify(item);
    return asciiOnly
      ? text.replace(
          /[\u0080-\uffff]/g,
          (ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, "0")}`,
        )
      : text;
  };
  return encode(value);
}

/** Django's `json_script` body: ASCII-only JSON with `<`, `>` and `&` escaped. */
export function jsonScript(value: unknown): string {
  return pythonJson(value, true)
    .replaceAll("<", "\\u003C")
    .replaceAll(">", "\\u003E")
    .replaceAll("&", "\\u0026");
}

const SITEMAP_ROUTES: readonly [string, string, string][] = [
  ["/", "1.0", "weekly"],
  ["/projetos", "0.9", "weekly"],
  ["/seja-cliente", "0.9", "monthly"],
  ["/politica-de-privacidade", "0.3", "yearly"],
];

/** Escapes text for an XML element. */
function xmlEscape(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

/** Builds `sitemap.xml`: the public routes, then every catalog project. */
export function sitemapXml(siteUrl: string, slugs: readonly string[]): string {
  const entries = [
    ...SITEMAP_ROUTES,
    ...slugs.map((slug): [string, string, string] => [`/projetos/${slug}`, "0.8", "monthly"]),
  ];
  const urls = entries
    .map(
      ([route, priority, changefreq]) =>
        `<url><loc>${xmlEscape(`${siteUrl}${route}`)}</loc><changefreq>${changefreq}</changefreq><priority>${priority}</priority></url>`,
    )
    .join("");
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
    `${urls}\n` +
    "</urlset>\n"
  );
}

/** Builds `robots.txt`: blocks `/api/` and points to the sitemap. */
export function robotsTxt(siteUrl: string): string {
  return ["User-agent: *", "Disallow: /api/", "", `Sitemap: ${siteUrl}/sitemap.xml`].join("\n");
}
