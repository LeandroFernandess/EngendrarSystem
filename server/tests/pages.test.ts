import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { renderManifestAssets, viteAssets } from "../assets.js";
import { fallbackFile } from "../hero.js";
import { jsonLd } from "../seo.js";
import { hashedName } from "../staticFiles.js";
import { makeApp } from "./helpers.js";

const SITE = "https://engendrar.ind.br";
const get = (app: Parameters<typeof request>[0], route: string) =>
  request(app).get(route).set("Host", "testserver");

describe("SPA shell and SEO", () => {
  const { app, ctx } = makeApp();

  it.each([
    ["/", "Projetos que conectam ideias à fabricação", "Apoio técnico externo"],
    ["/projetos", "Projetos mecânicos", "modelos 3D interativos"],
    ["/seja-cliente", "Seja um cliente", "1 dia útil"],
    ["/politica-de-privacidade", "Política de Privacidade", "LGPD"],
  ])("serves %s with its SEO metadata", async (route, title, description) => {
    const response = await get(app, route);
    expect(response.status).toBe(200);
    expect(response.text).toContain(title);
    expect(response.text).toContain(description);
    expect(response.text).toContain(`rel="canonical" href="${SITE}${route}"`);
    expect(response.text).toContain(`property="og:url" content="${SITE}${route}"`);
    expect(response.text).toContain('property="og:locale" content="pt_BR"');
    expect(response.text).not.toContain('name="robots"');
  });

  it("serves a catalog project and 404s an unknown one or route with noindex", async () => {
    const slug = ctx.catalog.projects[0]!.slug;
    const project = await get(app, `/projetos/${slug}`);
    expect(project.status).toBe(200);
    expect(project.text).toContain(`rel="canonical" href="${SITE}/projetos/${slug}"`);
    for (const route of [
      "/projetos/projeto-inexistente",
      "/rota-inexistente",
      "/projetos/",
      "/Projetos",
    ]) {
      const missing = await get(app, route);
      expect(missing.status).toBe(404);
      expect(missing.text).toContain('id="root"');
      expect(missing.text).toContain("Página não encontrada");
      expect(missing.text).toContain('name="robots" content="noindex"');
    }
  });

  it("preloads the first cover on /projetos and the hero only on /", async () => {
    const stem = ctx.catalog.projects[0]!.cover.file.replace(/\.[^.]+$/, "");
    expect((await get(app, "/projetos")).text).toContain(`/static/projects/${stem}.`);
    const preload = /<link rel="preload" as="image" type="image\/avif"[^>]*>/g;
    const home = (await get(app, "/")).text;
    const links = home.match(preload) ?? [];
    expect(links).toHaveLength(2);
    expect(links[0]).toContain('media="(max-width: 640px)"');
    expect(links[1]).toContain('media="(min-width: 641px)"');
    for (const route of ["/projetos", "/seja-cliente", "/rota-inexistente"]) {
      const html = (await get(app, route)).text;
      expect(html.match(preload)).toBeNull();
      expect(html).toContain('<script id="hero-images" type="application/json">');
    }
  });

  it("embeds the hero JSON and an absolute og:image", async () => {
    const html = (await get(app, "/")).text;
    const match = /<script id="hero-images" type="application\/json">(.*?)<\/script>/.exec(html);
    const data = JSON.parse(match![1]!);
    expect(data.crops.map((crop: { name: string }) => crop.name)).toEqual(["mobile", "desktop"]);
    expect(data.crops[0].webp).toMatch(/hero-mobile-720\.[0-9a-f]{12}\.webp 720w/);
    expect(data.src).toMatch(/\.webp$/);
    expect(html).toContain(`<meta property="og:image" content="${SITE}/static/`);
    expect(html).toContain('<meta property="og:image:alt"');
  });

  it("embeds the JSON-LD with a nonce and escapes HTML metacharacters", async () => {
    const response = await get(app, "/");
    expect(response.text).toMatch(/<script type="application\/ld\+json" nonce="[\w-]+">/);
    expect(response.text).toContain('"@type": "LocalBusiness"');
    const hostile = jsonLd("https://x.example/</script><script>alert(1)&");
    expect(hostile).not.toContain("</script>");
    expect(hostile).toContain("\\u003c/script\\u003e");
    expect(hostile).toContain("\\u0026");
  });

  it("redirects /contato permanently and adds the missing slash to API paths", async () => {
    const contato = await get(app, "/contato");
    expect([contato.status, contato.headers.location]).toEqual([301, "/seja-cliente"]);
    const services = await get(app, "/api/services?x=1");
    expect([services.status, services.headers.location]).toEqual([301, "/api/services/?x=1"]);
  });

  it("serves sitemap, robots and health", async () => {
    const sitemap = await get(app, "/sitemap.xml");
    for (const route of ["/", "/projetos", "/seja-cliente", "/politica-de-privacidade"]) {
      expect(sitemap.text).toContain(`<loc>${SITE}${route}</loc>`);
    }
    for (const project of ctx.catalog.projects) {
      expect(sitemap.text).toContain(`${SITE}/projetos/${project.slug}</loc>`);
    }
    expect(sitemap.text).not.toContain("/api/");
    expect(sitemap.text).not.toContain("/contato");
    const robots = await get(app, "/robots.txt");
    expect(robots.text).toBe(`User-agent: *\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap.xml`);
    const health = await get(app, "/health/");
    expect([health.status, health.body]).toEqual([200, { status: "ok" }]);
    expect(health.headers["cache-control"]).toContain("no-store");
  });
});

describe("Vite assets", () => {
  const manifest = {
    "index.html": {
      file: "assets/index-abc123.js",
      css: ["assets/index-abc123.css"],
      imports: ["chunk-shared"],
    },
    "chunk-shared": {
      file: "assets/chunk-shared-def456.js",
      css: ["assets/chunk-shared-def456.css"],
    },
  };

  it("emits the manifest entry, its CSS and imported chunks", () => {
    const html = renderManifestAssets(manifest);
    expect(html).toContain('<script type="module" src="/static/assets/index-abc123.js"></script>');
    expect(html).toContain('<link rel="stylesheet" href="/static/assets/index-abc123.css">');
    expect(html).toContain(
      '<link rel="modulepreload" href="/static/assets/chunk-shared-def456.js">',
    );
    expect(html).toContain('<link rel="stylesheet" href="/static/assets/chunk-shared-def456.css">');
    expect(renderManifestAssets({})).toContain('no "index.html" entry');
  });

  it("reports a missing build and never emits the nonce meta in build mode", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "vite-"));
    const base = {
      devMode: false,
      devServerUrl: "http://localhost:5173",
      distDir: dir,
      nonce: "abc123",
    };
    expect(viteAssets(base)).toContain("vite build not found");
    mkdirSync(path.join(dir, ".vite"));
    writeFileSync(path.join(dir, ".vite", "manifest.json"), JSON.stringify(manifest));
    expect(viteAssets(base)).not.toContain("csp-nonce");
  });

  it("emits the dev server scripts after the signed React Refresh preamble", () => {
    const html = viteAssets({
      devMode: true,
      devServerUrl: "http://localhost:5173",
      distDir: "",
      nonce: "abc123",
    });
    expect(html).toContain('<meta property="csp-nonce" nonce="abc123">');
    expect(html).toContain('<script type="module" nonce="abc123">');
    expect(html).toContain('src="http://localhost:5173/@vite/client"');
    expect(html.indexOf("@react-refresh")).toBeLessThan(html.indexOf("src/main.tsx"));
    expect(html.indexOf("csp-nonce")).toBeLessThan(html.indexOf("@vite/client"));
    const bare = viteAssets({
      devMode: true,
      devServerUrl: "http://localhost:5173",
      distDir: "",
      nonce: "",
    });
    expect(bare).not.toContain("csp-nonce");
  });

  it("ignores VITE_DEV_MODE in production", async () => {
    const { loadConfig } = await import("../config.js");
    expect(loadConfig({ NODE_ENV: "test", VITE_DEV_MODE: "true" }).viteDevMode).toBe(true);
    const production = {
      NODE_ENV: "production",
      VITE_DEV_MODE: "true",
      CSRF_SECRET: "x".repeat(40),
      ALLOWED_HOSTS: "example.com",
      SITE_URL: "https://example.com",
      IP_HASH_SALT: "s",
      WHATSAPP_NUMBER: "5531999999999",
      NOTIFICATION_RECIPIENTS: "a@example.com",
      RESEND_API_KEY: "re_test",
      PORT: "3000",
    };
    expect(loadConfig(production).viteDevMode).toBe(false);
  });
});

describe("static files", () => {
  const { app, ctx } = makeApp();
  const project = ctx.catalog.projects.find((item) => item.model)!;
  const modelUrl = ctx.catalog.modelUrl(project)!;

  it("names catalog files with the WhiteNoise 12-character MD5", () => {
    expect(hashedName("a/cover.webp", Buffer.from("x"))).toBe("a/cover.9dd4e461268c.webp");
    expect(modelUrl).toMatch(/\.[0-9a-f]{12}\.glb$/);
  });

  it("serves a GLB with its MIME type, immutable cache and Range support", async () => {
    const full = await get(app, modelUrl)
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => done(null, Buffer.concat(chunks)));
      });
    expect(full.status).toBe(200);
    expect(full.headers["content-type"]).toBe("model/gltf-binary");
    expect(full.headers["cache-control"]).toBe("public, max-age=31536000, immutable");
    expect((full.body as Buffer).subarray(0, 4).toString()).toBe("glTF");
    const range = await get(app, modelUrl).set("Range", "bytes=0-3");
    expect(range.status).toBe(206);
    expect(range.headers["content-range"]).toMatch(/^bytes 0-3\//);
    const plain = await get(app, `/static/projects/${project.model}`);
    expect([plain.status, plain.headers["cache-control"]]).toEqual([200, "public, max-age=60"]);
  });

  it("serves covers, hero images, the Vite build, Draco, the favicon and the e-mail mark", async () => {
    const cover = ctx.catalog.image(ctx.catalog.projects[0]!.cover).url;
    expect((await get(app, cover)).status).toBe(200);
    expect((await get(app, ctx.hero!.src)).headers["content-type"]).toBe("image/webp");
    for (const asset of [
      "/static/favicon.png",
      "/static/email/brand-mark.png",
      "/static/draco/draco_decoder.wasm",
    ]) {
      expect((await get(app, asset)).status, asset).toBe(200);
    }
    const shell = (await get(app, "/")).text;
    const script = /src="(\/static\/assets\/[^"]+\.js)"/.exec(shell)![1]!;
    const js = await get(app, script);
    expect(js.status).toBe(200);
    expect(js.headers["cache-control"]).toBe("public, max-age=31536000, immutable");
  });

  it("never serves the backup, secrets, sources or the build internals", async () => {
    for (const route of [
      "/static/../BACKUP/README.md",
      "/static/%2e%2e/.env",
      "/static/..%2f..%2f.env",
      "/BACKUP/README.md",
      "/.env",
      "/server/app.ts",
      "/package.json",
      "/node_modules/express/package.json",
      "/static/index.html",
      "/static/.vite/manifest.json",
      "/static/projects/../catalog.json",
      "/static/assets/../../../.env",
      "/server/tests/fixtures/django/email-lead.json",
    ]) {
      const response = await get(app, route);
      expect(response.status, route).toBe(404);
      expect(response.text, route).toContain('id="root"');
    }
  });
});

describe("hero fallback", () => {
  const crop = (...widths: number[]) => ({
    variants: { webp: widths.map((width) => ({ file: `f-${width}.webp`, width })) },
  });

  it("picks the widest WebP up to 1920 px, or the narrowest when all are wider", () => {
    expect(fallbackFile(crop(1280, 1536))).toBe("f-1536.webp");
    expect(fallbackFile(crop(1280, 1920, 2496))).toBe("f-1920.webp");
    expect(fallbackFile(crop(2496, 3000))).toBe("f-2496.webp");
  });
});
