import { expect, test } from "@playwright/test";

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
  expect(response?.headers()["content-security-policy-report-only"]).toContain(
    "default-src 'self'",
  );
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  const found = await page.evaluate(
    () =>
      (window as unknown as { __cspViolations?: unknown[] }).__cspViolations ??
      [],
  );
  console.log("VIOLATIONS_HOME:", JSON.stringify(found));
  expect(found).toEqual([]);
});

test("CSP Report-Only: zero violations with the 3D viewer open", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/projetos");
  const firstCard = page
    .getByRole("link", { name: /Abrir detalhes do projeto/ })
    .first();
  await firstCard.scrollIntoViewIfNeeded();
  await firstCard.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("tab", { name: "Modelo 3D" }).click();
  await expect(dialog.locator("canvas").first()).toBeVisible({
    timeout: 60_000,
  });
  await page.waitForTimeout(3_000);
  const found = await page.evaluate(
    () =>
      (window as unknown as { __cspViolations?: unknown[] }).__cspViolations ??
      [],
  );
  console.log("VIOLATIONS_VIEWER:", JSON.stringify(found));
  expect(found).toEqual([]);
});

test("CSP Report-Only: zero violations on the forms", async ({ page }) => {
  await page.goto("/seja-cliente");
  await page.getByLabel("CNPJ").fill("11.222.333/0001-81");
  await page.getByLabel("Razão social").fill("Metalúrgica Teste Ltda");
  await page.getByLabel("UF").selectOption("MG");
  await page.getByRole("combobox", { name: "Cidade *" }).fill("Cont");
  await page.waitForTimeout(1_000);
  const found = await page.evaluate(
    () =>
      (window as unknown as { __cspViolations?: unknown[] }).__cspViolations ??
      [],
  );
  console.log("VIOLATIONS_FORMS:", JSON.stringify(found));
  expect(found).toEqual([]);
});

test("CSP Report-Only: zero violations with hover and route transitions", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const cta = page.locator(".site-header__cta");
  const box = (await cta.boundingBox())!;
  await page.mouse.move(box.x + 3, box.y + box.height / 2);
  await page.mouse.move(box.x + box.width - 3, box.y + box.height / 2, {
    steps: 4,
  });
  await page.mouse.move(box.x + box.width + 50, box.y + box.height / 2, {
    steps: 4,
  });
  await page.keyboard.press("Tab");
  for (const name of [
    "Projetos",
    "Central técnica",
    "Seja um cliente",
    "Início",
  ]) {
    await page.getByRole("link", { name }).first().click();
    await page.waitForTimeout(900);
  }
  const found = await page.evaluate(
    () =>
      (window as unknown as { __cspViolations?: unknown[] }).__cspViolations ??
      [],
  );
  console.log("VIOLATIONS_MOTION:", JSON.stringify(found));
  expect(found).toEqual([]);
});

test("CSP Report-Only: zero violations on the partnership scene and the assembly", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/seja-cliente");
  await page.getByRole("button", { name: /^Etapa 3:/ }).click();
  await page.getByRole("button", { name: /^Etapa 4:/ }).click();
  await page.getByRole("button", { name: "Repetir" }).click();
  await page.waitForTimeout(2_500);
  await page.goto("/projetos");
  await page.getByRole("button", { name: "Vista explodida" }).click();
  await page.getByRole("button", { name: "Montar de novo" }).click();
  await page.waitForTimeout(1_500);
  const found = await page.evaluate(
    () =>
      (window as unknown as { __cspViolations?: unknown[] }).__cspViolations ??
      [],
  );
  console.log("VIOLATIONS_SCENES:", JSON.stringify(found));
  expect(found).toEqual([]);
});

test("CSP Report-Only: zero violations with the animated modal, its tabs and the floating WhatsApp", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.route("**/*.glb", (route) => route.abort());
  await page.goto("/projetos");
  await page
    .locator('a.project-card__link[href="/projetos/garfo-paleteiro"]')
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("tab", { name: "Imagens" }).click();
  await page.waitForTimeout(400);
  await dialog.getByRole("tab", { name: "Modelo 3D" }).click();
  await dialog.getByRole("button", { name: "Fechar" }).hover();
  await page.waitForTimeout(400);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  const float = page.locator("a.whatsapp-float");
  const box = (await float.boundingBox())!;
  await page.mouse.move(box.x - 30, box.y + box.height / 2);
  await page.mouse.move(box.x + 4, box.y + box.height / 2, { steps: 4 });
  await page.waitForTimeout(500);
  const found = await page.evaluate(
    () =>
      (window as unknown as { __cspViolations?: unknown[] }).__cspViolations ??
      [],
  );
  console.log("VIOLATIONS_MODAL:", JSON.stringify(found));
  expect(found).toEqual([]);
});
