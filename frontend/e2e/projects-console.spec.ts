import { expect, test } from "@playwright/test";

/**
 * Sprint 4 DoD (RF-03, RF-04, RNF-05): opening and closing the 3D model of
 * every published project leaves the browser console free of errors, page
 * errors and CSP violations.
 */

test("zero erros de console ao abrir e fechar o modelo 3D de cada projeto", async ({
  page,
}) => {
  test.setTimeout(420_000);
  await page.setViewportSize({ width: 1280, height: 900 });

  const projects: { slug: string }[] = await (
    await page.request.get("/api/projects/")
  ).json();
  expect(projects.length).toBeGreaterThan(0);

  const problems: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      problems.push(`console.error: ${message.text()}`);
    }
  });
  page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));

  for (const { slug } of projects) {
    await page.goto("/projetos");
    await page.waitForLoadState("networkidle");
    await page.locator(`a[href="/projetos/${slug}"]`).first().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("tab", { name: "Modelo 3D" }).click();
    await expect(dialog.locator("canvas").first()).toBeVisible({
      timeout: 60_000,
    });
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(/\/projetos$/);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }

  expect(problems).toEqual([]);
});
