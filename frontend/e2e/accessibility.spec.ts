import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/**
 * RNF-04 (Sprint 7): zero violações `serious`/`critical` do axe-core em
 * todas as rotas públicas. O relatório em docs/ACCESSIBILITY_REPORT.md
 * consolida o roteiro manual de teclado, zoom e reflow.
 */

const ROUTES = ["/", "/projetos", "/contato", "/seja-cliente", "/central-tecnica", "/politica-de-privacidade"];

for (const route of ROUTES) {
  test(`axe: zero violações serious/critical em ${route}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(route);
    await page.waitForLoadState("networkidle");
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze();
    const serious = results.violations.filter((v) =>
      ["serious", "critical"].includes(v.impact ?? ""),
    );
    console.log(
      `AXE ${route}: ${results.violations.length} violação(ões); serious/critical: ${serious.length}`,
      JSON.stringify(serious.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length }))),
    );
    expect(serious).toEqual([]);
  });

  test(`axe: zero violações em ${route} (mobile 390px)`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(route);
    await page.waitForLoadState("networkidle");
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze();
    const serious = results.violations.filter((v) =>
      ["serious", "critical"].includes(v.impact ?? ""),
    );
    console.log(
      `AXE-MOBILE ${route}: serious/critical: ${serious.length}`,
      JSON.stringify(serious.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length }))),
    );
    expect(serious).toEqual([]);
  });
}
