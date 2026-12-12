import { expect, test, type Page } from "@playwright/test";

/**
 * Sprint 13 (RF-10, RNF-11): in /seja-cliente the UF `<select>` and the city
 * `<input>` share the same top and height in every state of the row, and all
 * text inputs and selects of the form have the same resting height.
 *
 * The `desktop` (Chromium) and `desktop-webkit` projects run the two-column
 * widths; "iPhone 13" and "Pixel 7" run the one-column case.
 */

const TOLERANCE = 0.5;
const MIN_CONTROL_HEIGHT = 48;
const TWO_COLUMN_WIDTHS = [
  { width: 1440, height: 900 },
  { width: 768, height: 1024 },
  { width: 640, height: 900 },
];

interface Box {
  top: number;
  height: number;
  width: number;
}

/** Page-relative box of a control, independent of the scroll position. */
async function box(page: Page, selector: string): Promise<Box> {
  return page.locator(selector).evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return {
      top: rect.top + window.scrollY,
      height: rect.height,
      width: rect.width,
    };
  });
}

/** Asserts that UF and city start at the same top and have the same height. */
async function expectAligned(page: Page, label: string) {
  const state = await box(page, "#lead-state");
  const city = await box(page, "#lead-city");
  expect(
    Math.abs(state.top - city.top),
    `${label}: top of #lead-state (${state.top}) vs #lead-city (${city.top})`,
  ).toBeLessThanOrEqual(TOLERANCE);
  expect(
    Math.abs(state.height - city.height),
    `${label}: height of #lead-state (${state.height}) vs #lead-city (${city.height})`,
  ).toBeLessThanOrEqual(TOLERANCE);
}

/** Opens /seja-cliente and waits for the lists of the form to settle. */
async function openForm(page: Page, { citiesDown = false } = {}) {
  if (citiesDown) {
    await page.route("**/api/localidades/ufs/*/municipios/", (route) =>
      route.fulfill({ status: 503, body: "{}" }),
    );
  }
  await page.goto("/seja-cliente");
  await expect(page.locator("#lead-state")).toBeVisible();
  await page.waitForLoadState("networkidle");
}

/** Fills the fields that do not interfere with UF and city. */
async function fillRest(page: Page) {
  await page.getByLabel("CNPJ").fill("11.222.333/0001-81");
  await page.getByLabel("Razão social").fill("Metalúrgica Layout Ltda");
  await page.getByLabel("Nome do responsável").fill("Ana Ferreira");
  await page.getByLabel("E-mail corporativo").fill("ana@metalurgicalayout.com");
  await page.getByLabel("Telefone / WhatsApp").fill("31912341234");
}

test.describe("UF and city in the two-column row", () => {
  test.skip(
    ({ isMobile }) => isMobile,
    "the mobile projects run the one-column case below",
  );

  for (const viewport of TWO_COLUMN_WIDTHS) {
    const size = `${viewport.width}x${viewport.height}`;

    test(`empty UF, chosen UF and unavailable list at ${size}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await openForm(page);
      await expectAligned(page, `${size}, UF empty`);

      await page.locator("#lead-state").selectOption("MG");
      await expect(page.locator("#lead-city-hint")).toHaveText(
        /Digite para filtrar|Lista indisponível/,
      );
      await expectAligned(page, `${size}, UF chosen`);
    });

    test(`city list unavailable (503) at ${size}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await openForm(page, { citiesDown: true });
      await page.locator("#lead-state").selectOption("MG");
      await expect(page.locator("#lead-city-hint")).toHaveText(
        "Lista indisponível: digite o nome da cidade.",
      );
      await expectAligned(page, `${size}, list unavailable`);
    });

    test(`error messages of UF and city at ${size}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await openForm(page);
      await fillRest(page);

      await page.getByRole("button", { name: /enviar/i }).click();
      await expect(page.locator("#lead-state-error")).not.toBeEmpty();
      await expect(page.locator("#lead-city-error")).not.toBeEmpty();
      await expectAligned(page, `${size}, both errors`);

      await page.locator("#lead-state").selectOption("MG");
      await page.getByRole("button", { name: /enviar/i }).click();
      await expect(page.locator("#lead-state-error")).toBeEmpty();
      await expect(page.locator("#lead-city-error")).not.toBeEmpty();
      await expectAligned(page, `${size}, only city error`);

      await page.locator("#lead-city").fill("Contagem");
      await page.locator("#lead-state").selectOption("");
      await expect(page.locator("#lead-city")).toBeDisabled();
      await expect(page.locator("#lead-city")).toHaveValue("");
      await page.getByRole("button", { name: /enviar/i }).click();
      await expect(page.locator("#lead-state-error")).not.toBeEmpty();
      await expectAligned(page, `${size}, UF cleared`);
    });
  }
});

test("UF and city share height and width in one column", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "one column is measured in the mobile projects");
  await openForm(page);
  const state = await box(page, "#lead-state");
  const city = await box(page, "#lead-city");
  expect(Math.abs(state.height - city.height)).toBeLessThanOrEqual(TOLERANCE);
  expect(Math.abs(state.width - city.width)).toBeLessThanOrEqual(TOLERANCE);
});

test("every text input and select of the form has the same height", async ({
  page,
}) => {
  await openForm(page);
  const heights = await page
    .locator(
      '.form input:not([type="checkbox"]):not([type="radio"]), .form select',
    )
    .evaluateAll((elements) =>
      elements
        .filter((element) => !element.closest(".hp-field"))
        .map((element) => ({
          id: element.id || element.getAttribute("name") || element.tagName,
          height: element.getBoundingClientRect().height,
        })),
    );
  expect(heights.length).toBeGreaterThanOrEqual(8);
  const reference = heights[0].height;
  for (const { id, height } of heights) {
    expect(height, `height of #${id}`).toBeGreaterThanOrEqual(
      MIN_CONTROL_HEIGHT,
    );
    expect(
      Math.abs(height - reference),
      `height of #${id} (${height}) vs ${reference}`,
    ).toBeLessThanOrEqual(TOLERANCE);
  }
});
