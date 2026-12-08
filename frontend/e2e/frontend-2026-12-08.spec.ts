import { expect, test } from "@playwright/test";

/**
 * Regressions for the 2026-12-08 front-end changes: Contato removed,
 * WhatsApp dock above the footer, IBGE cities, unselectable demand type,
 * single "Enviando…" and the scroll-linked text.
 */

test("/contato leva ao formulário Seja um cliente", async ({ page }) => {
  await page.goto("/contato");
  await expect(page).toHaveURL(/\/seja-cliente$/);
  await expect(page.getByRole("heading", { level: 1, name: "Seja um cliente" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Navegação principal" }).getByRole("link")).toHaveCount(4);
});

test("WhatsApp: verde do app, acompanha a tela e para acima do rodapé", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const button = page.getByRole("link", { name: "Conversar pelo WhatsApp" });
  await expect(button).toHaveCSS("background-color", "rgb(37, 211, 102)");
  // Middle of the page: pinned near the bottom of the viewport.
  await page.evaluate(() => window.scrollTo(0, 1200));
  const mid = await button.boundingBox();
  expect(800 - (mid!.y + mid!.height)).toBeLessThan(40);
  // End of the page: never over the footer.
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(200);
  const end = await button.boundingBox();
  const footer = await page.locator("footer").boundingBox();
  expect(end!.y + end!.height).toBeLessThanOrEqual(footer!.y);
});

test("Seja um cliente: um único WhatsApp, aviso, cidades por UF e demanda desmarcável", async ({ page }) => {
  await page.goto("/seja-cliente");
  await expect(page.locator(".whatsapp-float")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Conversar pelo WhatsApp" })).toHaveCount(1);
  await expect(page.getByText(/servem para facilitar o nosso contato/)).toBeVisible();

  await page.getByLabel("UF").selectOption("MG");
  const city = page.getByRole("combobox", { name: "Cidade *" });
  await city.fill("conta");
  // IBGE reachable -> filtered suggestions; unreachable -> free-text hint.
  const listbox = page.getByRole("listbox", { name: "Sugestões de cidade" });
  const hint = page.getByText("Lista indisponível: digite o nome da cidade.");
  await expect(listbox.or(hint)).toBeVisible({ timeout: 15_000 });
  if (await listbox.isVisible()) {
    await expect(listbox.getByRole("option", { name: "Contagem" })).toBeVisible();
    await listbox.getByRole("option", { name: "Contagem" }).click();
    await expect(city).toHaveValue("Contagem");
  }

  const recurring = page.getByRole("radio", { name: "Recorrente" });
  await recurring.check();
  await recurring.click();
  await expect(recurring).not.toBeChecked();
});

test("Enviando… aparece uma única vez durante o envio", async ({ page }) => {
  await page.route("**/api/leads/", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1_500));
    await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ ok: true, message: "ok" }) });
  });
  await page.goto("/seja-cliente");
  await page.getByLabel("CNPJ").fill("11.222.333/0001-81");
  await page.getByLabel("Razão social").fill("Metalúrgica Envio Ltda");
  await page.getByLabel("Nome do responsável").fill("Ana Ferreira");
  await page.getByLabel("E-mail corporativo").fill("compras@metalurgicaenvio.com.br");
  await page.getByLabel("Telefone / WhatsApp").fill("31912341234");
  await page.getByLabel("UF").selectOption("MG");
  await page.getByRole("combobox", { name: "Cidade *" }).fill("Contagem");
  await page.getByLabel("Segmento de atuação").selectOption("metalworking");
  await page.getByRole("checkbox", { name: /Desenvolvimento de projetos mecânicos/ }).check();
  await page.getByRole("radio", { name: "Pontual" }).check();
  await page.getByLabel("Prazo desejado").selectOption("days_30");
  await page.getByLabel("Descrição da necessidade").fill("Projeto de dispositivo de içamento para a linha de montagem.");
  await page.getByRole("checkbox", { name: /Li e concordo/ }).check();
  await page.getByRole("button", { name: "Enviar solicitação" }).click();
  await expect(page.getByRole("button", { name: "Enviando…" })).toBeDisabled();
  // The status region keeps "Enviando…" for screen readers only (.sr-only):
  // exactly one copy is shown on screen.
  const shown = await page.evaluate(
    () =>
      [...document.querySelectorAll("body *")].filter(
        (el) =>
          el.childElementCount === 0 &&
          el.textContent?.trim() === "Enviando…" &&
          !el.closest(".sr-only"),
      ).length,
  );
  expect(shown).toBe(1);
  await expect(page.locator("#lead-status .sr-only")).toHaveText("Enviando…");
});

test("texto da home surge com a rolagem (scroll-driven)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const title = page.getByRole("heading", { name: "Diferenciais" });
  const opacityBefore = await title.evaluate((el) => Number(getComputedStyle(el).opacity));
  await title.scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 200);
  await page.waitForTimeout(300);
  const opacityInView = await title.evaluate((el) => Number(getComputedStyle(el).opacity));
  expect(opacityBefore).toBeLessThan(1);
  expect(opacityInView).toBeGreaterThan(0.95);
});
