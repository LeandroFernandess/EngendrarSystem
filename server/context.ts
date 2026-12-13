/**
 * Everything a route needs, built once at startup (or by a test).
 */
import { readFileSync } from "node:fs";
import ejs from "ejs";
import { viteAssets } from "./assets.js";
import { Catalog } from "./catalog.js";
import type { Config } from "./config.js";
import { loadHeroImages } from "./hero.js";
import type { HeroImages } from "./hero.js";
import { Localities } from "./localities.js";
import type { FetchFn } from "./localities.js";
import { consoleLogger, createTransport, escapeHtml } from "./mail.js";
import type { Logger, Transport } from "./mail.js";
import { PATHS } from "./paths.js";
import { PolicySource } from "./policy.js";
import { RateLimiter } from "./rateLimit.js";
import { jsonLd, jsonScript, seoForRoute } from "./seo.js";
import type { Seo } from "./seo.js";
import { StaticIndex } from "./staticFiles.js";

export interface AppDeps {
  config: Config;
  transport?: Transport;
  logger?: Logger;
  fetchFn?: FetchFn;
  now?: () => Date;
  paths?: Partial<typeof PATHS>;
}

export interface ShellRequest {
  route: string;
  slug?: string;
  nonce: string;
}

export interface AppContext {
  config: Config;
  transport: Transport;
  logger: Logger;
  now: () => Date;
  paths: typeof PATHS;
  files: StaticIndex;
  catalog: Catalog;
  hero: HeroImages | null;
  localities: Localities;
  rateLimiter: RateLimiter;
  policy: PolicySource;
  renderShell(request: ShellRequest): string;
}

const DEFAULT_OG_ALT = "Engendrar Soluções Mecânicas — projetos mecânicos e documentação";

/** Builds the shared context: file index, catalog, hero, clients and the shell renderer. */
export function createContext(deps: AppDeps): AppContext {
  const config = deps.config;
  const paths = { ...PATHS, ...deps.paths };
  const logger = deps.logger ?? consoleLogger;
  const files = new StaticIndex()
    .addHashedDirectory("projects", paths.projectsStatic)
    .addHashedDirectory("pages/hero", paths.heroStatic);
  const catalog = new Catalog(paths.catalog, files);
  const hero = loadHeroImages(paths.heroStatic, files);
  const template = ejs.compile(readFileSync(paths.spaView, "utf8"), { escape: escapeHtml });
  const heroJson = hero ? jsonScript(hero) : "";
  const ld = jsonLd(config.siteUrl);
  const absolute = (url: string) => new URL(url, `${config.siteUrl}/`).href;

  const ogImage = (route: string, slug?: string): Pick<Seo, "image" | "imageAlt"> => {
    if (route === "/" && hero) return { image: absolute(hero.src), imageAlt: DEFAULT_OG_ALT };
    const project = (slug ? catalog.find(slug) : undefined) ?? catalog.projects[0];
    if (!project) return { image: "", imageAlt: "" };
    const cover = catalog.image(project.cover);
    return { image: absolute(cover.url), imageAlt: cover.alt || project.title };
  };

  const renderShell = ({ route, slug, nonce }: ShellRequest): string => {
    const path = slug ? route.replace("{slug}", slug) : route;
    const seo: Seo = { ...seoForRoute(config.siteUrl, path), ...ogImage(route, slug) };
    const first = catalog.projects[0];
    const coverPreload = route === "/projetos" && first ? catalog.image(first.cover) : null;
    return template({
      seo,
      coverPreload,
      hero,
      heroPreload: route === "/",
      heroJson,
      jsonLd: ld,
      nonce,
      viteAssets: viteAssets({
        devMode: config.viteDevMode,
        devServerUrl: config.viteDevServerUrl,
        distDir: paths.frontendDist,
        nonce,
      }),
    });
  };

  return {
    config,
    transport: deps.transport ?? createTransport(config, logger),
    logger,
    now: deps.now ?? (() => new Date()),
    paths,
    files,
    catalog,
    hero,
    localities: new Localities(deps.fetchFn ?? fetch, () => Date.now(), logger),
    rateLimiter: new RateLimiter(),
    policy: new PolicySource(paths.privacyPolicy),
    renderShell,
  };
}
