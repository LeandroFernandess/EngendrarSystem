import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const ROUTES = [
  "/",
  "/projetos",
  "/seja-cliente",
  "/central-tecnica",
  "/politica-de-privacidade",
];

for (const route of ROUTES) {
  test(`axe: zero violações serious/critical em ${route}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(route);
    await page.waitForLoadState("networkidle");
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
      .analyze();
    const serious = results.violations.filter((v) =>
      ["serious", "critical"].includes(v.impact ?? ""),
    );
    console.log(
      `AXE ${route}: ${results.violations.length} violação(ões); serious/critical: ${serious.length}`,
      JSON.stringify(
        serious.map((v) => ({
          id: v.id,
          impact: v.impact,
          nodes: v.nodes.length,
        })),
      ),
    );
    expect(serious).toEqual([]);
  });

  test(`axe: zero violações em ${route} (mobile 390px)`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(route);
    await page.waitForLoadState("networkidle");
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
      .analyze();
    const serious = results.violations.filter((v) =>
      ["serious", "critical"].includes(v.impact ?? ""),
    );
    console.log(
      `AXE-MOBILE ${route}: serious/critical: ${serious.length}`,
      JSON.stringify(
        serious.map((v) => ({
          id: v.id,
          impact: v.impact,
          nodes: v.nodes.length,
        })),
      ),
    );
    expect(serious).toEqual([]);
  });
}

/**
 * Runs axe over the page, or over one region of it, and returns the serious
 * and critical violations.
 */
async function seriousViolations(
  page: import("@playwright/test").Page,
  region?: string,
) {
  const builder = new AxeBuilder({ page }).withTags([
    "wcag2a",
    "wcag2aa",
    "wcag22aa",
  ]);
  const results = await (region ? builder.include(region) : builder).analyze();
  return results.violations.filter((v) =>
    ["serious", "critical"].includes(v.impact ?? ""),
  );
}

test("axe: zero violações com o menu mobile aberto (320, 360 e 768 px)", async ({
  page,
}) => {
  for (const [width, height] of [
    [320, 568],
    [360, 780],
    [768, 1024],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Menu" }).click();
    await expect(page.locator(".mobile-nav__panel")).toBeVisible();
    await page.waitForTimeout(400);
    const serious = await seriousViolations(page);
    console.log(`AXE-MENU ${width}px: serious/critical: ${serious.length}`);
    expect(serious).toEqual([]);
  }
});

test("axe: zero violações com o modal de projeto aberto, nas duas abas", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.route("**/*.glb", (route) => route.abort());
  await page.goto("/projetos");
  await page
    .locator('a.project-card__link[href="/projetos/garfo-paleteiro"]')
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.waitForTimeout(700);
  const model = await seriousViolations(page, '[role="dialog"]');
  console.log(`AXE-MODAL modelo: serious/critical: ${model.length}`);
  expect(model).toEqual([]);
  await page.getByRole("tab", { name: "Imagens" }).click();
  await page.waitForTimeout(600);
  const images = await seriousViolations(page, '[role="dialog"]');
  console.log(`AXE-MODAL imagens: serious/critical: ${images.length}`);
  expect(images).toEqual([]);
});

test("axe: zero violações com a cena da parceria resolvida e com o hover", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/seja-cliente");
  await page.waitForLoadState("networkidle");
  const solved = await seriousViolations(page);
  console.log(`AXE-PARCERIA etapa 4: serious/critical: ${solved.length}`);
  expect(solved).toEqual([]);
  await page.getByRole("button", { name: /^Etapa 1:/ }).click();
  const problem = await seriousViolations(page);
  console.log(`AXE-PARCERIA etapa 1: serious/critical: ${problem.length}`);
  expect(problem).toEqual([]);
});

test("axe: zero violações em /seja-cliente com os erros visíveis e a lista de cidades aberta", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/seja-cliente");
  await page.waitForLoadState("networkidle");

  await page.getByRole("button", { name: /enviar/i }).click();
  await expect(page.locator("#lead-state-error")).not.toBeEmpty();
  await expect(page.locator("#lead-city-error")).not.toBeEmpty();
  const withErrors = await seriousViolations(page);
  console.log(`AXE-FORM erros: serious/critical: ${withErrors.length}`);
  expect(withErrors).toEqual([]);

  await page.locator("#lead-state").selectOption("MG");
  await expect(page.locator("#lead-city-hint")).toHaveText(
    "Digite para filtrar as cidades da UF.",
  );
  await page.locator("#lead-city").fill("Con");
  await expect(page.locator("#lead-city")).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await expect(
    page.getByRole("listbox").getByRole("option").first(),
  ).toBeVisible();
  const withList = await seriousViolations(page);
  console.log(`AXE-FORM lista: serious/critical: ${withList.length}`);
  expect(withList).toEqual([]);
});
