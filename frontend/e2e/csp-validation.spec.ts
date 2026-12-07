import { expect, test } from "@playwright/test";

/**
 * D-10/RNF-05: validate the Report-Only CSP by collecting
 * `securitypolicyviolation` events while the home loads, the /projetos
 * viewer renders a GLB (Draco: wasm-unsafe-eval, blob:) and the forms are
 * exercised. Zero violations lets the policy be promoted to blocking.
 */

const violations: { url: string; directive: string; sample: string }[] = [];

test.beforeEach(async ({ page }) => {
  violations.length = 0;
  await page.addInitScript(() => {
    document.addEventListener(
      "securitypolicyviolation",
      (event) => {
        const e = event as SecurityPolicyViolationEvent;
        const w = window as unknown as { __cspViolations?: unknown[] };
        (w.__cspViolations ||= []).push({
          violatedDirective: e.violatedDirective,
          documentURI: e.documentURI,
          sample: (e.sample || "").slice(0, 120),
        });
      },
      true,
    );
  });
});

test("CSP Report-Only: zero violations on home", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.headers()["content-security-policy-report-only"]).toContain("default-src 'self'");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  const found = await page.evaluate(() => (window as unknown as { __cspViolations?: unknown[] }).__cspViolations ?? []);
  console.log("VIOLATIONS_HOME:", JSON.stringify(found));
  expect(found).toEqual([]);
});

test("CSP Report-Only: zero violations with the 3D viewer open", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/projetos");
  const firstCard = page.getByRole("link", { name: /Abrir detalhes do projeto/ }).first();
  await firstCard.scrollIntoViewIfNeeded();
  await firstCard.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("tab", { name: "Modelo 3D" }).click();
  await expect(dialog.locator("canvas").first()).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(3_000);
  const found = await page.evaluate(() => (window as unknown as { __cspViolations?: unknown[] }).__cspViolations ?? []);
  console.log("VIOLATIONS_VIEWER:", JSON.stringify(found));
  expect(found).toEqual([]);
});

test("CSP Report-Only: zero violations on the forms", async ({ page }) => {
  await page.goto("/contato");
  await page.getByLabel(/Empresa \/ Pessoa física/).fill("Metalúrgica Teste Ltda");
  await page.getByLabel("Telefone *").fill("(31) 9 1234-1234");
  await page.getByLabel("E-mail *").fill("contato@metalurgicateste.com.br");
  await page.getByLabel("Sua necessidade *").fill("CSP report-only validation message.");
  const formStatus = page.getByRole("status");
  await page.getByRole("button", { name: "Enviar mensagem" }).click();
  await expect(formStatus).toContainText("Mensagem enviada", { timeout: 30_000 });

  await page.goto("/seja-cliente");
  await page.getByLabel("CNPJ").fill("11.222.333/0001-81");
  await page.getByLabel("Razão social").fill("Metalúrgica Teste Ltda");
  const found = await page.evaluate(() => (window as unknown as { __cspViolations?: unknown[] }).__cspViolations ?? []);
  console.log("VIOLATIONS_FORMS:", JSON.stringify(found));
  expect(found).toEqual([]);
});
