import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/**
 * Sprint 12: the "Início" → project → close flow on a
 * touch phone, in WebKit ("iPhone 13") and Chromium ("Pixel 7"). Runs only in
 * the two mobile projects of `playwright.config.ts`.
 */

/** Taps the first project of "Projetos desenvolvidos" on the home page. */
async function tapFirstFeaturedProject(page: Page) {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const title = page.getByRole("heading", { name: "Projetos desenvolvidos" });
  await title.scrollIntoViewIfNeeded();
  const link = page.locator("a.featured-project").first();
  await expect(link).toBeVisible();
  const href = await link.getAttribute("href");
  await page.evaluate(() => {
    const w = window as unknown as {
      __noReload: boolean;
      __tapAt?: number;
      __doneAt?: number;
    };
    w.__noReload = true;
    document.addEventListener(
      "click",
      () => {
        w.__tapAt = performance.now();
        const check = () => {
          const dialog = document.querySelector('[role="dialog"]');
          const main = document.querySelector("#conteudo");
          const ready =
            dialog &&
            main?.getAttribute("data-route-phase") === "idle" &&
            Number(getComputedStyle(dialog).opacity) === 1;
          if (ready) w.__doneAt = performance.now();
          else requestAnimationFrame(check);
        };
        requestAnimationFrame(check);
      },
      { capture: true, once: true },
    );
  });
  await link.tap();
  return { href: href! };
}

test.describe("Início → projeto → fechar no celular", () => {
  test("o modal abre completo em ≤ 1,5 s e fechar mostra a grade, sem recarregar", async ({
    page,
  }) => {
    const { href } = await tapFirstFeaturedProject(page);
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 1_500 });
    // The modal budget is asserted below; the route phase can settle after the
    // dialog is visible on a busy CI runner, so give the visual transition its
    // own allowance instead of coupling it to the 1.5 s modal criterion.
    await expect(page.locator("#conteudo")).toHaveAttribute(
      "data-route-phase",
      "idle",
      { timeout: 3_000 },
    );
    await page.waitForFunction(
      () => (window as unknown as { __doneAt?: number }).__doneAt !== undefined,
    );
    const elapsed = await page.evaluate(() => {
      const w = window as unknown as { __tapAt: number; __doneAt: number };
      return w.__doneAt - w.__tapAt;
    });
    console.log(`toque até o modal completo: ${Math.round(elapsed)} ms`);
    expect(elapsed).toBeLessThanOrEqual(1_500);

    const state = await page.evaluate(() => {
      const inside = (element: Element | null) => {
        if (!element) return false;
        const box = element.getBoundingClientRect();
        return (
          box.width > 0 &&
          box.height > 0 &&
          box.top >= 0 &&
          box.left >= 0 &&
          box.right <= window.innerWidth + 1 &&
          box.bottom <= window.innerHeight + 1
        );
      };
      const opacity = (element: Element | null) =>
        element ? Number(getComputedStyle(element).opacity) : -1;
      const title = document.querySelector("#project-modal-title");
      const close = document.querySelector(".project-modal__close");
      const tabs = document.querySelector(".project-modal__tabs");
      const card = document.querySelector(".project-modal__card");
      const main = document.querySelector("main");
      const overlay = document.querySelector(".project-modal");
      return {
        titleInside: inside(title),
        closeInside: inside(close),
        tabsInside: inside(tabs),
        cardOpacity: opacity(card),
        overlayOpacity: opacity(overlay),
        mainOpacity: opacity(main),
        cardTransform: card ? getComputedStyle(card).transform : "",
        stillLoading:
          document.querySelector(".project-modal__loading") !== null,
      };
    });
    expect(state.stillLoading).toBe(false);
    expect(state.titleInside).toBe(true);
    expect(state.closeInside).toBe(true);
    expect(state.tabsInside).toBe(true);
    expect(state.cardOpacity).toBe(1);
    expect(state.overlayOpacity).toBe(1);
    expect(state.mainOpacity).not.toBe(0);

    await page.getByRole("button", { name: "Fechar" }).tap();
    await expect(page).toHaveURL(/\/projetos$/);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    const card = page.locator(".project-card").first();
    await expect(card).toBeVisible();
    await expect(card).toBeInViewport({ timeout: 3_000 });
    expect(
      await page.evaluate(
        () => (window as unknown as { __noReload?: boolean }).__noReload,
      ),
    ).toBe(true);
  });
});

test.describe("carga 3D com o modal aberto", () => {
  test("com o modal aberto a partir de Início nenhum card monta viewer nem pede GLB", async ({
    page,
  }) => {
    const glbs: string[] = [];
    page.on("request", (request) => {
      if (/\.glb(\?|$)/.test(request.url())) glbs.push(request.url());
    });
    await tapFirstFeaturedProject(page);
    await expect(page.getByRole("dialog")).toBeVisible({ timeout: 1_500 });
    await page.waitForTimeout(4_000);

    const cards = await page.evaluate(() =>
      Array.from(
        document.querySelectorAll<HTMLElement>("[data-card-model]"),
      ).map((node) => ({
        status: node.dataset.viewerStatus ?? "none",
        canvases: node.querySelectorAll("canvas").length,
      })),
    );
    expect(cards.length).toBeGreaterThan(0);
    for (const card of cards) {
      expect(["none", "queued"]).toContain(card.status);
      expect(card.canvases).toBe(0);
    }
    expect(glbs.length).toBeLessThanOrEqual(1);
  });

  test("ao fechar o modal os cards voltam a carregar o preview, como em", async ({
    page,
  }) => {
    await tapFirstFeaturedProject(page);
    await expect(page.getByRole("dialog")).toBeVisible({ timeout: 1_500 });
    await page.waitForTimeout(3_000);
    await page.getByRole("button", { name: "Fechar" }).tap();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect
      .poll(
        () =>
          page.evaluate(() =>
            Array.from(
              document.querySelectorAll<HTMLElement>("[data-card-model]"),
            ).some((node) =>
              ["loading", "loaded"].includes(node.dataset.viewerStatus ?? ""),
            ),
          ),
        { timeout: 15_000 },
      )
      .toBe(true);
  });
});

test.describe("perda do contexto WebGL", () => {
  test("o modal mostra as imagens com o aviso e nenhum canvas vazio em ≤ 500 ms", async ({
    page,
  }) => {
    await page.goto("/projetos/garfo-paleteiro");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.waitForSelector(".project-modal__viewer canvas");
    await page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>(
        ".project-modal__viewer canvas",
      )!;
      const context = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
      const extension = context?.getExtension("WEBGL_lose_context");
      if (!extension) throw new Error("WEBGL_lose_context unavailable");
      extension.loseContext();
    });
    const notice = page.getByText(
      "Não foi possível exibir o modelo 3D neste aparelho.",
    );
    await expect(notice).toBeVisible({ timeout: 500 });
    await expect(page.locator(".project-modal__viewer")).toHaveCount(0);
    await expect(page.locator(".project-modal canvas")).toHaveCount(0);
    await expect(
      page.locator(".project-modal__panel img").first(),
    ).toBeVisible();
  });

  test("o card volta à capa, sem canvas vazio", async ({ page }) => {
    await page.goto("/projetos");
    const card = page.locator("[data-card-model]").first();
    await card.scrollIntoViewIfNeeded();
    await expect(card).toHaveAttribute("data-viewer-status", "loaded", {
      timeout: 30_000,
    });
    await page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>(
        "[data-card-model] canvas",
      )!;
      const context = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
      context?.getExtension("WEBGL_lose_context")?.loseContext();
    });
    await expect(card).toHaveAttribute("data-viewer-status", "failed", {
      timeout: 1_000,
    });
    await expect(card.locator("canvas")).toHaveCount(0);
    await expect(page.locator(".project-card__cover").first()).toBeVisible();
  });
});

test.describe("acessibilidade do modal no celular", () => {
  /** Runs axe on the open modal and returns the serious and critical findings. */
  async function seriousViolations(page: Page) {
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
      .analyze();
    return results.violations
      .filter((violation) =>
        ["serious", "critical"].includes(violation.impact ?? ""),
      )
      .map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        nodes: violation.nodes.map((node) => node.target.join(" ")),
      }));
  }

  test("axe: zero violações serious/critical com o modal aberto a partir de Início", async ({
    page,
  }) => {
    await tapFirstFeaturedProject(page);
    await expect(page.getByRole("dialog")).toBeVisible({ timeout: 1_500 });
    await page.waitForTimeout(800);
    expect(await seriousViolations(page)).toEqual([]);
  });

  test("axe: zero violações serious/critical com o aviso de perda do contexto WebGL", async ({
    page,
  }) => {
    await page.goto("/projetos/garfo-paleteiro");
    await page.waitForSelector(".project-modal__viewer canvas");
    await page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>(
        ".project-modal__viewer canvas",
      )!;
      const context = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
      context?.getExtension("WEBGL_lose_context")?.loseContext();
    });
    await expect(
      page.getByText("Não foi possível exibir o modelo 3D neste aparelho."),
    ).toBeVisible({ timeout: 500 });
    await page.waitForTimeout(500);
    expect(await seriousViolations(page)).toEqual([]);
  });
});
