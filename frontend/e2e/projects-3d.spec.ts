import { expect, test } from "@playwright/test";

const GLB_PATTERN = /\.glb/i;
const DRACO_PATTERN = /draco/i;
const VIEWER_CHUNK = /viewer|three/i;

test.describe("orçamento de rede (RF-03, RNF-03)", () => {
  test("home não baixa .glb, draco nem chunk do viewer", async ({ page }) => {
    const urls: string[] = [];
    page.on("request", (request) => urls.push(request.url()));
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    const offenders = urls.filter(
      (url) => GLB_PATTERN.test(url) || DRACO_PATTERN.test(url) || VIEWER_CHUNK.test(url),
    );
    expect(offenders).toEqual([]);
  });

  test("/projetos carrega no máximo 2 GLB simultâneos", async ({ page }) => {
    // 6 GLBs (dois de ~18 MB) em lotes sequenciais de concorrência 2 + decode
    // em headless: o timeout default de 30 s é curto demais (~31 s medidos
    // com scroll completo em máquina local).
    test.setTimeout(90_000);
    let inflight = 0;
    let maxInflight = 0;
    page.on("request", (request) => {
      if (GLB_PATTERN.test(request.url())) {
        inflight += 1;
        maxInflight = Math.max(maxInflight, inflight);
      }
    });
    const settle = (request: { url(): string }) => {
      if (GLB_PATTERN.test(request.url())) inflight -= 1;
    };
    page.on("requestfinished", settle);
    page.on("requestfailed", settle);

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/projetos");
    // Rola até o fim para todos os 6 cards entrarem na viewport. Os GLBs
    // partem do hold inicial (idle/2,5s), então aguardamos as 6 requisições
    // explicitamente antes do networkidle.
    await page.evaluate(() =>
      window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }),
    );
    await page.waitForFunction(
      () =>
        performance.getEntriesByType("resource").filter((r) => /\.glb/.test(r.name)).length >= 6,
      { timeout: 30_000 },
    );
    await page.waitForLoadState("networkidle");
    expect(maxInflight).toBeLessThanOrEqual(2);
  });
});

test.describe("modal 3D (RF-04)", () => {
  test("abre via card, troca de aba e fecha descartando o canvas", async ({ page }) => {
    // O GLB do card aberto compete com os previews em fila (hold liberado no
    // idle) — canvas visível pode levar além do timeout default de 30 s.
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/projetos");
    await page.waitForLoadState("networkidle");

    const canvasesBefore = await page.locator("canvas").count();

    await page.getByRole("link", { name: /Abrir detalhes do projeto/ }).first().click();
    await expect(page).toHaveURL(/\/projetos\/[a-z0-9-]+/);
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    // Aba "Modelo 3D": nenhum GLB foi requisitado pelo modal na aba Imagens.
    const glbRequests: string[] = [];
    page.on("request", (request) => {
      if (GLB_PATTERN.test(request.url())) glbRequests.push(request.url());
    });

    await dialog.getByRole("tab", { name: "Modelo 3D" }).click();
    await expect(dialog.locator("canvas").first()).toBeVisible({ timeout: 30_000 });
    const canvasesOpen = await page.locator("canvas").count();
    expect(canvasesOpen).toBeGreaterThan(canvasesBefore);

    // Fecha com Esc: o modal sai do DOM (o canvas do modal vai embora com
    // ele); cards podem terminar de carregar em paralelo.
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(/\/projetos$/);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(await page.locator("canvas").count()).toBeLessThanOrEqual(canvasesOpen);
  });

  test("URL direta /projetos/:slug abre o modal (RF-04)", async ({ page }) => {
    const listResponse = await page.request.get("/api/projects/");
    const projects = await listResponse.json();
    test.skip(projects.length === 0, "nenhum projeto publicado");

    await page.goto(`/projetos/${projects[0].slug}`);
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("heading", { level: 2 })).toContainText(projects[0].title);
  });

  test("slug inexistente responde 404 no servidor", async ({ page }) => {
    const response = await page.request.get("/projetos/slug-inexistente");
    expect(response.status()).toBe(404);
  });
});
