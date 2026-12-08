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
    // 6 GLBs (two of ~18 MB) in sequential batches of concurrency 2 + decode
    // in headless: the default 30 s timeout is too short (~31 s measured with
    // a full scroll on a local machine).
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
    // Scroll to the end so all 6 cards enter the viewport. The GLBs start after
    // the initial hold (idle/2.5s), so wait for the 6 requests explicitly
    // before networkidle.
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
    // The open card's GLB competes with the queued previews (hold released on
    // idle): the visible canvas may take longer than the default 30 s timeout.
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/projetos");
    await page.waitForLoadState("networkidle");

    await page.getByRole("link", { name: /Abrir detalhes do projeto/ }).first().click();
    await expect(page).toHaveURL(/\/projetos\/[a-z0-9-]+/);
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    // "Modelo 3D" tab: the modal requested no GLB while on the Imagens tab.
    const glbRequests: string[] = [];
    page.on("request", (request) => {
      if (GLB_PATTERN.test(request.url())) glbRequests.push(request.url());
    });

    await dialog.getByRole("tab", { name: "Modelo 3D" }).click();
    await expect(dialog.locator("canvas").first()).toBeVisible({ timeout: 30_000 });
    const modalCanvas = await dialog.locator("canvas").first().elementHandle();

    // Esc closes the modal and its canvas leaves the DOM with it. A page-wide
    // canvas count would not work: cards may finish loading in the meantime.
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(/\/projetos$/);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(await modalCanvas!.evaluate((canvas) => canvas.isConnected)).toBe(false);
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
