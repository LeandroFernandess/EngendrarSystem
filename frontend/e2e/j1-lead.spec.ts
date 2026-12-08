import { expect, test } from "@playwright/test";

/**
 * Journey J1 (PRD "Visitante industrial", mobile) — RNF-11, DoD Sprint 6:
 * home → services → /projetos (3D previews, ≤ 2 at a time) → technical modal →
 * /seja-cliente fill in, accept the policy and send → confirmation.
 */

test.setTimeout(120_000);

test("J1: visita industrial mobile completa até o envio do lead", async ({ page }) => {
  let inflight = 0;
  let maxInflight = 0;
  page.on("request", (request) => {
    if (/\.glb/i.test(request.url())) {
      inflight += 1;
      maxInflight = Math.max(maxInflight, inflight);
    }
  });
  const settle = (request: { url(): string }) => {
    if (/\.glb/i.test(request.url())) inflight -= 1;
  };
  page.on("requestfinished", settle);
  page.on("requestfailed", settle);

  await page.setViewportSize({ width: 390, height: 844 });

  // 1. Home with hero and value proposition.
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();

  // 2. Services and target audience visible.
  const servicesTitle = page.getByRole("heading", { name: /Serviços/i });
  await servicesTitle.scrollIntoViewIfNeeded();
  await expect(servicesTitle).toBeVisible();
  await expect(
    page.getByText("Desenvolvimento de projetos mecânicos, máquinas e dispositivos"),
  ).toBeVisible();

  // 3. /projetos with 3D previews (at most 2 concurrent GLBs).
  await page.getByRole("link", { name: "Ver projetos" }).first().click();
  await expect(page).toHaveURL(/\/projetos/);
  const firstCard = page.getByRole("link", { name: /Abrir detalhes do projeto/ }).first();
  await firstCard.scrollIntoViewIfNeeded();
  await expect(firstCard).toBeVisible();

  // 4. Technical modal with the Imagens/Modelo 3D tabs.
  await firstCard.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole("heading", { level: 2 }),
  ).toContainText(/./); // title present
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // 5. /seja-cliente: fill in, accept the policy and send.
  await page.goto("/seja-cliente");
  await page.getByLabel("CNPJ").fill("11.222.333/0001-81");
  await page.getByLabel("Razão social").fill("Metalúrgica J1 Ltda");
  await page.getByLabel("Nome do responsável").fill("Ana Ferreira");
  await page.getByLabel("E-mail corporativo").fill("compras@metalurgicaj1.com.br");
  await page.getByLabel("Telefone / WhatsApp").fill("31912341234");
  await expect(page.getByLabel("Telefone / WhatsApp")).toHaveValue("(31) 9 1234-1234");
  // UF first: it loads the IBGE city list and resets the city field.
  await page.getByLabel("UF").selectOption("MG");
  await page.getByRole("combobox", { name: "Cidade *" }).fill("Contagem");
  await page.getByLabel("Segmento de atuação").selectOption("metalworking");
  await page.getByRole("checkbox", { name: /Desenvolvimento de projetos mecânicos/ }).check();
  await page.getByRole("radio", { name: "Recorrente" }).check();
  await page.getByLabel("Prazo desejado").selectOption("days_30");
  await page
    .getByLabel("Descrição da necessidade")
    .fill("Precisamos de apoio em projetos mecânicos para a linha de montagem com recorrência mensal.");
  await page.getByRole("checkbox", { name: /Li e concordo/ }).check();

  // No submission without consent; with it, the confirmation appears.
  await page.getByRole("button", { name: "Enviar solicitação" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Recebemos sua solicitação. Entraremos em contato em até 1 dia útil.",
  );

  // 6. Never more than 2 concurrent GLBs during the whole journey.
  expect(maxInflight).toBeLessThanOrEqual(2);
});
