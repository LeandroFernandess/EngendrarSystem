import { expect, test } from "@playwright/test";

const ROUTES = [
  "/",
  "/projetos",
  "/central-tecnica",
  "/seja-cliente",
  "/politica-de-privacidade",
];
const WIDTHS = [320, 360, 390, 768, 1024, 1280, 1920];

test.describe("responsividade (RNF-01)", () => {
  for (const route of ROUTES) {
    for (const width of WIDTHS) {
      test(`sem overflow horizontal: ${route} @ ${width}px`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(route);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);
      });
    }
  }
});

test.describe("navegação por teclado (DoD da sprint)", () => {
  test("skip link recebe foco primeiro e leva o foco ao <main>", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/");
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("link", { name: "Pular para o conteúdo" }),
    ).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#conteudo")).toBeFocused();
  });

  test("menu móvel: abre com foco no primeiro link e Esc fecha devolvendo o foco", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 900 });
    await page.goto("/");
    const menuButton = page.getByRole("button", { name: "Menu" });
    await expect(menuButton).toBeVisible();

    await menuButton.click();
    await expect(menuButton).toHaveAttribute("aria-expanded", "true");
    const firstLink = page.getByRole("link", { name: "Início" }).last();
    await expect(firstLink).toBeFocused();

    await page.keyboard.press("Shift+Tab");
    const cta = page.getByRole("link", { name: "Solicitar orçamento" });
    await expect(cta).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(menuButton).toHaveAttribute("aria-expanded", "false");
    await expect(menuButton).toBeFocused();
  });

  test("cabeçalho desktop: Tab alcança os quatro itens e o CTA", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/");
    const expected = [
      "Pular para o conteúdo",
      "Engendrar Soluções Mecânicas — início",
      "Início",
      "Projetos",
      "Central técnica",
      "Seja um cliente",
      "Solicitar orçamento",
    ];
    for (const name of expected) {
      await page.keyboard.press("Tab");
      await expect(page.getByRole("link", { name, exact: true })).toBeFocused();
    }
  });
});
