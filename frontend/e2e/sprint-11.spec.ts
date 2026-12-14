import { expect, test, type Page } from "@playwright/test";

/**
 * Sprint 11:
 * review of the S10: clean console, hover on any surface, WhatsApp hover,
 * cursor, animated project modal, landscape scene headers, mobile menu and the
 * clearance of the floating WhatsApp button.
 */

const ROUTES = [
  "/",
  "/projetos",
  "/seja-cliente",
  "/politica-de-privacidade",
] as const;
const PROJECT = "/projetos/garfo-paleteiro";

/** Parses the scale of a computed `matrix(a, b, c, d, e, f)`. */
function matrixScale(transform: string): { x: number; y: number } {
  if (transform === "none") return { x: 1, y: 1 };
  const parts = transform
    .replace(/^matrix\(|\)$/g, "")
    .split(",")
    .map(Number);
  return { x: parts[0], y: parts[3] };
}

/** Collects console errors and warnings and CSP violations of the page. */
async function watchConsole(page: Page) {
  const problems: string[] = [];
  page.on("console", (message) => {
    const isDriverNoise = /^\[\.WebGL-/.test(message.text());
    if (
      !isDriverNoise &&
      (message.type() === "error" || message.type() === "warning")
    ) {
      problems.push(`${message.type()}: ${message.text()}`);
    }
  });
  page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
  await page.addInitScript(() => {
    document.addEventListener(
      "securitypolicyviolation",
      (event) => {
        const e = event as SecurityPolicyViolationEvent;
        const w = window as unknown as { __csp: string[] };
        (w.__csp ||= []).push(`${e.violatedDirective} ${e.blockedURI}`);
      },
      true,
    );
  });
  return {
    problems,
    violations: () =>
      page.evaluate(
        () => (window as unknown as { __csp?: string[] }).__csp ?? [],
      ),
  };
}

/** Opens the first project through its card and waits for the modal. */
async function openProject(page: Page) {
  await page.goto("/projetos");
  await page
    .locator('a.project-card__link[href="/projetos/garfo-paleteiro"]')
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("button", { name: "Fechar" })).toBeFocused();
}

test.describe("console limpo (D-18)", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test("nenhum erro, aviso nem violação de CSP nas rotas, no modal e nas trocas de rota", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const watch = await watchConsole(page);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    for (const route of ROUTES) {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      const button = page.locator(".site-header__cta");
      const box = (await button.boundingBox())!;
      await page.mouse.move(box.x + 4, box.y + 10);
      await page.mouse.move(box.x + box.width - 4, box.y + 10, { steps: 4 });
    }
    await openProject(page);
    await page.getByRole("tab", { name: "Imagens" }).click();
    await page.waitForTimeout(500);
    await page.getByRole("tab", { name: "Modelo 3D" }).click();
    await page.waitForTimeout(800);
    await page.getByRole("button", { name: "Fechar" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    for (const name of ["Seja um cliente", "Início"]) {
      await page.getByRole("link", { name }).first().click();
      await page.waitForTimeout(900);
    }
    expect(watch.problems).toEqual([]);
    expect(await watch.violations()).toEqual([]);
  });
});

test.describe("cursor de clique", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  /** Reads the cursor of every visible control of the page. */
  async function cursors(page: Page) {
    return page.evaluate(() => {
      const offenders: string[] = [];
      const controls = document.querySelectorAll<HTMLElement>(
        'button, [role="tab"], a[href]',
      );
      for (const element of controls) {
        const box = element.getBoundingClientRect();
        if (box.width === 0 || box.height === 0) continue;
        const cursor = getComputedStyle(element).cursor;
        const disabled = element.matches(":disabled, [aria-disabled='true']");
        const label =
          element.getAttribute("aria-label") ??
          element.textContent?.trim().slice(0, 30);
        if (disabled) {
          if (cursor !== "not-allowed" && cursor !== "progress") {
            offenders.push(`${label}: ${cursor} (disabled)`);
          }
        } else if (cursor !== "pointer") {
          offenders.push(`${label}: ${cursor}`);
        }
      }
      return offenders;
    });
  }

  for (const route of ROUTES) {
    test(`todo controle de ${route} mostra o cursor certo`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      expect(await cursors(page)).toEqual([]);
    });
  }

  test("o modal aberto também: abas, X e miniaturas", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openProject(page);
    expect(await cursors(page)).toEqual([]);
    await page.getByRole("tab", { name: "Imagens" }).click();
    expect(await cursors(page)).toEqual([]);
  });
});

test.describe("hover legível em qualquer superfície (8.3)", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test("o preenchimento de hover nunca é a cor do fundo do botão nem do contêiner", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const offenders: string[] = [];
    for (const route of ROUTES) {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      const found = await page.evaluate(() => {
        const out: string[] = [];
        const isSolid = (color: string) => {
          const match = /rgba?\(([^)]+)\)/.exec(color);
          if (!match) return false;
          const parts = match[1].split(",").map((part) => part.trim());
          return parts.length < 4 || Number(parts[3]) > 0.9;
        };
        const surface = (element: Element): string => {
          let node = element.parentElement;
          while (node) {
            const color = getComputedStyle(node).backgroundColor;
            if (isSolid(color)) return color;
            node = node.parentElement;
          }
          return getComputedStyle(document.body).backgroundColor;
        };
        const buttons = document.querySelectorAll(
          ".btn-primary, .btn-outline, .btn-dark, .btn-whatsapp, .whatsapp-float",
        );
        for (const button of buttons) {
          const fill = button.querySelector(".btn-fx__fill");
          if (!fill) continue;
          const fillColor = getComputedStyle(fill).backgroundColor;
          const own = getComputedStyle(button).backgroundColor;
          const around = surface(button);
          const name = (button.textContent || button.getAttribute("aria-label"))
            ?.trim()
            .slice(0, 28);
          if (fillColor === own) out.push(`${name}: fill = own background`);
          if (!button.matches(".whatsapp-float") && fillColor === around) {
            out.push(`${name}: fill = surface (${around})`);
          }
        }
        return out;
      });
      offenders.push(...found.map((item) => `${route} ${item}`));
    }
    expect(offenders).toEqual([]);
  });

  test("o botão escuro da chamada final vai para o branco com anel escuro sobre o bloco accent", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    const button = page.locator(".final-cta .btn-dark");
    await button.scrollIntoViewIfNeeded();
    const box = (await button.boundingBox())!;
    await page.mouse.move(box.x - 20, box.y + box.height / 2);
    await page.mouse.move(box.x + 3, box.y + box.height / 2, { steps: 2 });
    await page.waitForTimeout(500);
    const state = await button.evaluate((node) => {
      const fill = getComputedStyle(node.querySelector(".btn-fx__fill")!);
      const clone = getComputedStyle(node.querySelector(".btn-label__clone")!);
      const ring = getComputedStyle(node, "::after");
      const block = getComputedStyle(node.closest(".final-cta")!);
      return {
        fill: fill.backgroundColor,
        scale: fill.transform,
        label: clone.color,
        ring: ring.borderTopColor,
        ringWidth: ring.borderTopWidth,
        block: block.backgroundColor,
      };
    });
    expect(matrixScale(state.scale).x).toBeCloseTo(1, 1);
    expect(state.fill).toBe("rgb(255, 255, 255)");
    expect(state.label).toBe("rgb(17, 17, 17)");
    expect(state.ring).toBe("rgb(17, 22, 27)");
    expect(state.ringWidth).toBe("2px");
    expect(state.block).toBe("rgb(205, 179, 138)");
    expect(state.fill).not.toBe(state.block);
  });

  test("com movimento reduzido o botão da chamada final também troca de cor visível", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const button = page.locator(".final-cta .btn-dark");
    await button.scrollIntoViewIfNeeded();
    await button.hover();
    await page.waitForTimeout(200);
    const color = await button.evaluate(
      (node) => getComputedStyle(node).backgroundColor,
    );
    expect(color).toBe("rgb(255, 255, 255)");
  });
});

test.describe("hover do WhatsApp", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test("o botão inline vai para o claro com texto escuro no painel escuro", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/seja-cliente");
    const button = page.locator("a.btn-whatsapp");
    await button.scrollIntoViewIfNeeded();
    const box = (await button.boundingBox())!;
    await page.mouse.move(box.x - 20, box.y + box.height / 2);
    await page.mouse.move(box.x + 3, box.y + box.height / 2, { steps: 2 });
    await page.waitForTimeout(500);
    const state = await button.evaluate((node) => ({
      fill: getComputedStyle(node.querySelector(".btn-fx__fill")!)
        .backgroundColor,
      scale: getComputedStyle(node.querySelector(".btn-fx__fill")!).transform,
      label: getComputedStyle(node.querySelector(".btn-label__clone")!).color,
      rest: getComputedStyle(node).backgroundColor,
    }));
    expect(matrixScale(state.scale).x).toBeCloseTo(1, 1);
    expect(state.fill).toBe("rgb(244, 244, 242)");
    expect(state.label).toBe("rgb(17, 17, 17)");
    expect(state.rest).toBe(state.fill);
    await page.mouse.move(box.x - 80, box.y - 80, { steps: 3 });
    await page.waitForTimeout(500);
    expect(
      await button.evaluate((node) => getComputedStyle(node).backgroundColor),
    ).toBe("rgb(37, 211, 102)");
    await expect(
      page.getByRole("link", { name: "Conversar pelo WhatsApp" }),
    ).toHaveCount(1);
  });

  test("o flutuante enche de escuro em ≤ 400 ms, o glifo vira verde e o nome é único", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    const button = page.locator("a.whatsapp-float");
    const box = (await button.boundingBox())!;
    await page.mouse.move(box.x - 30, box.y + box.height / 2);
    await page.mouse.move(box.x + 3, box.y + box.height / 2, { steps: 2 });
    await page.waitForTimeout(420);
    const state = await button.evaluate((node) => ({
      fill: getComputedStyle(node.querySelector(".btn-fx__fill")!)
        .backgroundColor,
      scale: getComputedStyle(node.querySelector(".btn-fx__fill")!).transform,
      glyph: getComputedStyle(node.querySelector(".btn-label__clone")!).color,
    }));
    expect(matrixScale(state.scale).x).toBeCloseTo(1, 1);
    expect(state.fill).toBe("rgb(17, 22, 27)");
    expect(state.glyph).toBe("rgb(37, 211, 102)");
    await expect(
      page.getByRole("link", { name: "Conversar pelo WhatsApp" }),
    ).toHaveCount(1);
    await page.mouse.move(box.x - 80, box.y - 80, { steps: 4 });
    await page.waitForTimeout(400);
    const rest = await button.evaluate(
      (node) =>
        getComputedStyle(node.querySelector(".btn-fx__fill")!).transform,
    );
    expect(matrixScale(rest).x).toBeCloseTo(0, 1);
  });

  test("em tela de toque o flutuante não fica com hover preso", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      hasTouch: true,
      isMobile: true,
      viewport: { width: 390, height: 844 },
    });
    const page = await context.newPage();
    await page.goto("/");
    expect(
      await page.evaluate(() => document.documentElement.dataset.fx),
    ).toBeUndefined();
    await page.evaluate(() =>
      document.addEventListener(
        "click",
        (event) => event.preventDefault(),
        true,
      ),
    );
    await page.locator("a.whatsapp-float").tap();
    await page.waitForTimeout(500);
    const scale = matrixScale(
      await page
        .locator("a.whatsapp-float .btn-fx__fill")
        .evaluate((node) => getComputedStyle(node).transform),
    );
    expect(Math.min(scale.x, scale.y)).toBeCloseTo(0, 1);
    await context.close();
  });
});

test.describe("controles das cenas", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test.beforeEach(async ({ page }) => {
    await page.route("**/*.glb", (route) => route.abort());
  });

  test("as ações da montagem e da parceria animam como os outros botões", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    for (const [route, name] of [
      ["/projetos", "Repetir"],
      ["/seja-cliente", "Repetir"],
    ] as const) {
      await page.goto(route);
      const button = page.getByRole("button", { name });
      await button.scrollIntoViewIfNeeded();
      const box = (await button.boundingBox())!;
      await page.mouse.move(box.x - 20, box.y + box.height / 2);
      await page.mouse.move(box.x + 3, box.y + box.height / 2, { steps: 2 });
      await page.waitForTimeout(500);
      const fill = await button
        .locator(".btn-fx__fill")
        .evaluate((node) => getComputedStyle(node).transform);
      expect(matrixScale(fill).x).toBeCloseTo(1, 1);
    }
  });

  test("a etapa numerada enche um círculo do centro e a atual não tem hover", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/projetos");
    await page.getByRole("button", { name: /^Etapa 5:/ }).click();
    await page.mouse.move(5, 5);
    await page.waitForTimeout(300);
    const other = page.getByRole("button", { name: /^Etapa 2:/ });
    await other.hover();
    await page.waitForTimeout(500);
    const state = await other.evaluate((node) => {
      const fill = getComputedStyle(node.querySelector(".dot-fill")!);
      return {
        opacity: fill.opacity,
        scale: fill.transform,
        background: fill.backgroundColor,
        glyph: getComputedStyle(node.querySelector(".dot-glyph__on")!).color,
      };
    });
    expect(Number(state.opacity)).toBeCloseTo(1, 1);
    expect(matrixScale(state.scale).x).toBeCloseTo(1, 1);
    expect(state.background).toBe("rgb(17, 17, 17)");
    expect(state.glyph).toBe("rgb(243, 239, 233)");
    const current = page.getByRole("button", { name: /^Etapa 5:/ });
    await current.hover();
    await page.waitForTimeout(500);
    expect(
      await current.evaluate(
        (node) => getComputedStyle(node.querySelector(".dot-fill")!).visibility,
      ),
    ).toBe("hidden");
  });
});

test.describe("modal de projeto animado (D-19)", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test("abre subindo em ≤ 400 ms e fecha em ≤ 250 ms, devolvendo o foco ao card", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.route("**/*.glb", (route) => route.abort());
    await page.goto("/projetos");
    const link = page.locator(
      'a.project-card__link[href="/projetos/garfo-paleteiro"]',
    );
    await link.scrollIntoViewIfNeeded();
    await page.evaluate(() => {
      const w = window as unknown as {
        __samples: Array<[number, number, string]>;
      };
      w.__samples = [];
      const tick = () => {
        const card = document.querySelector(".project-modal__card");
        if (card) {
          const style = getComputedStyle(card);
          w.__samples.push([
            performance.now(),
            Number(style.opacity),
            style.transform,
          ]);
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await link.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.waitForTimeout(700);
    const opening = await page.evaluate(
      () =>
        (window as unknown as { __samples: Array<[number, number, string]> })
          .__samples,
    );
    const first = opening[0];
    expect(first[1]).toBeLessThan(1);
    const risingAt = opening.findIndex(
      ([, , transform]) => transform !== "none",
    );
    expect(risingAt).toBeGreaterThanOrEqual(0);
    const done = opening.find(
      ([, opacity, transform], index) =>
        index > risingAt && opacity >= 0.999 && transform === "none",
    )!;
    expect(done).toBeDefined();
    expect(done[0] - first[0]).toBeLessThanOrEqual(450);

    await page.evaluate(() => {
      (window as unknown as { __samples: unknown[] }).__samples = [];
    });
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    const closing = await page.evaluate(
      () =>
        (window as unknown as { __samples: Array<[number, number, string]> })
          .__samples,
    );
    expect(closing.length).toBeGreaterThan(1);
    expect(closing[closing.length - 1][0] - closing[0][0]).toBeLessThanOrEqual(
      300,
    );
    expect(closing.some(([, opacity]) => opacity > 0 && opacity < 1)).toBe(
      true,
    );
    await expect(page).toHaveURL(/\/projetos$/);
    await expect(link).toBeFocused();
  });

  test("o fundo e o botão voltar também fecham, com a mesma saída", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await openProject(page);
    await page.mouse.click(8, 8);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page).toHaveURL(/\/projetos$/);
    await openProject(page);
    await page.goBack();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page).toHaveURL(/\/projetos$/);
  });

  test("o indicador desliza para a aba escolhida e cinco trocas em 1 s deixam um painel só", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await openProject(page);
    const model = page.getByRole("tab", { name: "Modelo 3D" });
    const images = page.getByRole("tab", { name: "Imagens" });
    const indicator = page.locator(".project-modal__tab-indicator");
    await images.click();
    await page.waitForTimeout(500);
    const imagesLeft = (await images.boundingBox())!.x;
    expect(
      Math.abs((await indicator.boundingBox())!.x - imagesLeft),
    ).toBeLessThanOrEqual(1);
    await expect(page.locator(".project-modal__gallery")).toBeVisible();
    for (let index = 0; index < 5; index += 1) {
      await (index % 2 === 0 ? model : images).click();
      await page.waitForTimeout(120);
    }
    await images.click();
    await page.waitForTimeout(700);
    await expect(page.locator("#panel-media")).toHaveCount(1);
    await expect(page.locator(".project-modal__gallery")).toBeVisible();
    expect(
      Math.abs(
        (await indicator.boundingBox())!.x - (await images.boundingBox())!.x,
      ),
    ).toBeLessThanOrEqual(1);
    const panel = await page.locator("#panel-media").evaluate((node) => {
      const style = getComputedStyle(node);
      return { opacity: style.opacity, transform: style.transform };
    });
    expect(panel.opacity).toBe("1");
    expect(panel.transform).toBe("none");
  });

  test("o X ganha o círculo e gira 90° no hover, e volta ao sair", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await openProject(page);
    const close = page.getByRole("button", { name: "Fechar" });
    await close.hover();
    await page.waitForTimeout(500);
    const hover = await close.evaluate((node) => ({
      fill: Number(getComputedStyle(node.querySelector(".dot-fill")!).opacity),
      glyph: getComputedStyle(node.querySelector(".dot-glyph")!).transform,
    }));
    expect(hover.fill).toBeCloseTo(1, 1);
    expect(hover.glyph).toBe("matrix(0, 1, -1, 0, 0, 0)");
    await page.mouse.move(640, 880, { steps: 4 });
    await page.waitForTimeout(500);
    const rest = await close.evaluate((node) => ({
      fill: Number(getComputedStyle(node.querySelector(".dot-fill")!).opacity),
      glyph: getComputedStyle(node.querySelector(".dot-glyph")!).transform,
    }));
    expect(rest.fill).toBeCloseTo(0, 1);
    expect(
      rest.glyph === "none" || rest.glyph === "matrix(1, 0, 0, 1, 0, 0)",
    ).toBe(true);
  });

  test("a abertura direta pela URL não anima", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.addInitScript(() => {
      const w = window as unknown as { __opacities: number[] };
      w.__opacities = [];
      const tick = () => {
        const card = document.querySelector(".project-modal__card");
        if (card) w.__opacities.push(Number(getComputedStyle(card).opacity));
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await page.goto(PROJECT);
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.waitForTimeout(500);
    const opacities = await page.evaluate(
      () => (window as unknown as { __opacities: number[] }).__opacities,
    );
    expect(opacities.length).toBeGreaterThan(0);
    expect(opacities.every((value) => value === 1)).toBe(true);
  });

  test("com movimento reduzido não há deslocamento, escala nem giro", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/projetos");
    await page.evaluate(() => {
      const w = window as unknown as { __moved: boolean };
      w.__moved = false;
      const tick = () => {
        for (const selector of [
          ".project-modal__card",
          "#panel-media",
          ".dot-glyph",
        ]) {
          const node = document.querySelector(selector);
          if (node && getComputedStyle(node).transform !== "none") {
            const t = getComputedStyle(node).transform;
            if (t !== "matrix(1, 0, 0, 1, 0, 0)") w.__moved = true;
          }
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await page
      .locator('a.project-card__link[href="/projetos/garfo-paleteiro"]')
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("tab", { name: "Imagens" }).click();
    await page.getByRole("button", { name: "Fechar" }).hover();
    await page.waitForTimeout(600);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(
      await page.evaluate(
        () => (window as unknown as { __moved: boolean }).__moved,
      ),
    ).toBe(false);
  });

  test("com o modal aberto nada fica por cima dele, nem o WhatsApp flutuante", async ({
    page,
  }) => {
    await openProject(page);
    const top = await page.evaluate(() => {
      const point = document.elementFromPoint(1228, 748);
      return point?.closest(".project-modal") !== null;
    });
    expect(top).toBe(true);
  });
});

test.describe("cabeçalhos com cena em paisagem", () => {
  for (const [route, bar, card] of [
    ["/projetos", ".asm .ps-bar", ".asm-stage"],
    ["/seja-cliente", ".ps-bar", ".ps-stage"],
  ] as const) {
    for (const [width, height] of [
      [1024, 768],
      [1280, 800],
      [1440, 900],
    ] as const) {
      test(`${route} @ ${width}×${height}: controles acima do card em paisagem, texto centralizado`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height });
        await page.goto(route);
        await page.waitForLoadState("networkidle");
        const barBox = (await page.locator(bar).boundingBox())!;
        const cardBox = (await page.locator(card).boundingBox())!;
        expect(barBox.y + barBox.height).toBeLessThanOrEqual(cardBox.y + 1);
        expect(cardBox.width / cardBox.height).toBeGreaterThanOrEqual(1.5);
        const sceneCol = (await page
          .locator(".page-header__scene")
          .boundingBox())!;
        const textCol = (await page
          .locator(".page-header__text")
          .boundingBox())!;
        const sceneCenter = sceneCol.y + sceneCol.height / 2;
        const textCenter = textCol.y + textCol.height / 2;
        expect(Math.abs(sceneCenter - textCenter)).toBeLessThanOrEqual(24);
        if (width >= 1280) {
          const header = (await page.locator(".page-header").boundingBox())!;
          expect(header.y + header.height).toBeLessThanOrEqual(height);
        }
      });
    }
  }

  test("/seja-cliente: o painel da etapa e o link ficam na coluna do texto, abaixo do texto de abertura", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/seja-cliente");
    const lede = (await page.locator(".page-header .lede").boundingBox())!;
    const panel = (await page.locator(".ps-panel-slot").boundingBox())!;
    const link = (await page
      .getByRole("link", { name: "Ir para o formulário" })
      .boundingBox())!;
    const scene = (await page.locator(".page-header__scene").boundingBox())!;
    expect(panel.y).toBeGreaterThanOrEqual(lede.y + lede.height - 1);
    expect(link.y).toBeGreaterThanOrEqual(panel.y + panel.height - 1);
    expect(panel.x + panel.width).toBeLessThanOrEqual(scene.x);
  });

  for (const width of [320, 360, 768]) {
    for (const route of ["/projetos", "/seja-cliente"] as const) {
      test(`${route} @ ${width}px: alvos ≥ 44×44 e barra em até duas linhas`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(route);
        await page.waitForLoadState("networkidle");
        const small = await page.evaluate(() => {
          const out: string[] = [];
          const controls = document.querySelectorAll<HTMLElement>(
            ".page-header__scene button, .page-header__extra a, .ps-form-link",
          );
          for (const element of controls) {
            const box = element.getBoundingClientRect();
            if (box.width === 0) continue;
            if (box.width < 43.5 || box.height < 43.5) {
              out.push(
                `${element.getAttribute("aria-label") ?? element.textContent?.trim()} ${Math.round(box.width)}x${Math.round(box.height)}`,
              );
            }
          }
          return out;
        });
        expect(small).toEqual([]);
        const rows = await page.evaluate(() => {
          const bar = document.querySelector(".ps-bar")!;
          const tops = new Set(
            Array.from(bar.querySelectorAll("button")).map((button) =>
              Math.round(button.getBoundingClientRect().top / 4),
            ),
          );
          return tops.size;
        });
        expect(rows).toBeLessThanOrEqual(2);
      });
    }
  }

  test("/seja-cliente @ 360×780: legenda, barra, card e painel somam até 780 px", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto("/seja-cliente");
    await page.waitForLoadState("networkidle");
    const heights = await page.evaluate(() => {
      const h = (selector: string) =>
        document.querySelector(selector)!.getBoundingClientRect().height;
      return (
        h(".ps-legend") + h(".ps-bar") + h(".ps-stage") + h(".ps-panel-slot")
      );
    });
    expect(heights).toBeLessThanOrEqual(780);
  });
});

test.describe("menu mobile", () => {
  for (const [width, height] of [
    [320, 568],
    [360, 780],
    [768, 1024],
  ] as const) {
    test(`o painel cobre da base do cabeçalho à base da viewport @ ${width}×${height}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/");
      await page.getByRole("button", { name: "Menu" }).click();
      const panel = page.locator(".mobile-nav__panel");
      await expect(panel).toBeVisible();
      await page.waitForTimeout(400);
      const box = (await panel.boundingBox())!;
      const header = (await page.locator(".site-header").boundingBox())!;
      expect(Math.abs(box.y - (header.y + header.height))).toBeLessThanOrEqual(
        1,
      );
      expect(Math.abs(box.y + box.height - height)).toBeLessThanOrEqual(1);
      const scroll = await panel.evaluate((node) => ({
        scrollHeight: node.scrollHeight,
        clientHeight: node.clientHeight,
      }));
      expect(scroll.scrollHeight).toBeLessThanOrEqual(scroll.clientHeight);
      for (const name of [
        "Início",
        "Projetos",
        "Seja um cliente",
        "Solicitar orçamento",
      ]) {
        const item = (await panel.getByRole("link", { name }).boundingBox())!;
        expect(item.y).toBeGreaterThanOrEqual(0);
        expect(item.y + item.height).toBeLessThanOrEqual(height);
      }
    });
  }

  test("nenhum ancestral do painel cria bloco de contenção para elementos fixos", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto("/");
    await page.getByRole("button", { name: "Menu" }).click();
    const offenders = await page.evaluate(() => {
      const out: string[] = [];
      let node: Element | null = document.querySelector(".mobile-nav__panel");
      while (node && node !== document.documentElement) {
        const style = getComputedStyle(node);
        if (node !== document.querySelector(".mobile-nav__panel")) {
          for (const property of [
            "backdropFilter",
            "filter",
            "transform",
            "perspective",
            "contain",
          ] as const) {
            const value = style[property];
            if (value && value !== "none" && value !== "normal") {
              out.push(`${node.className} ${property}=${value}`);
            }
          }
        }
        node = node.parentElement;
      }
      return out;
    });
    expect(offenders).toEqual([]);
  });
});

test.describe("WhatsApp flutuante: folga e primeira dobra", () => {
  const WIDTHS = [320, 360, 390, 768, 1280];
  const PAGES = ["/", "/projetos", "/politica-de-privacidade"];

  for (const width of WIDTHS) {
    for (const route of PAGES) {
      test(`${route} @ ${width}px: no fim da página a folga é ≥ 16 px`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.goto(route);
        await page.waitForLoadState("networkidle");
        await page.evaluate(() =>
          window.scrollTo({
            top: document.documentElement.scrollHeight,
            behavior: "instant",
          }),
        );
        await page.waitForTimeout(500);
        const gap = await page.evaluate(() => {
          const float = document
            .querySelector(".whatsapp-float")!
            .getBoundingClientRect();
          let min = Infinity;
          for (const element of document.querySelectorAll("main *")) {
            const box = element.getBoundingClientRect();
            if (!box.width || !box.height) continue;
            const style = getComputedStyle(element);
            const paints =
              style.backgroundColor !== "rgba(0, 0, 0, 0)" ||
              ["IMG", "svg", "CANVAS", "A", "BUTTON", "INPUT"].includes(
                element.tagName,
              ) ||
              (element.childElementCount === 0 &&
                !!element.textContent?.trim());
            if (!paints) continue;
            if (!(box.left < float.right && box.right > float.left)) continue;
            const distance =
              box.bottom <= float.top
                ? float.top - box.bottom
                : box.top >= float.bottom
                  ? Infinity
                  : -1;
            min = Math.min(min, distance);
          }
          return min;
        });
        expect(gap).toBeGreaterThanOrEqual(16);
      });
    }
  }

  for (const [width, height] of [
    [360, 780],
    [390, 844],
  ] as const) {
    for (const route of ROUTES) {
      test(`${route} @ ${width}×${height}: o flutuante não cobre nenhum controle da primeira dobra`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height });
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.goto(route);
        await page.waitForLoadState("networkidle");
        await page.waitForTimeout(1_000);
        const covered = await page.evaluate(() => {
          const float = document.querySelector(".whatsapp-float");
          if (!float) return [];
          const f = float.getBoundingClientRect();
          const out: string[] = [];
          for (const element of document.querySelectorAll<HTMLElement>(
            "main a, main button",
          )) {
            const box = element.getBoundingClientRect();
            if (!box.width || !box.height) continue;
            const overlaps =
              box.left < f.right &&
              box.right > f.left &&
              box.top < f.bottom &&
              box.bottom > f.top;
            if (overlaps) {
              out.push(
                element.getAttribute("aria-label") ??
                  element.textContent?.trim().slice(0, 30) ??
                  "",
              );
            }
          }
          return out;
        });
        expect(covered).toEqual([]);
      });
    }
  }
});

/**
 * The site uses the system sans (Helvetica Neue on Apple, Arial on Windows,
 * Roboto on Android): the labels are also checked in Arial, the widest of
 * the three, so a Mac run catches what a Windows or Linux one would.
 */
const LABEL_FONTS = [null, "Arial"] as const;

test.describe("rótulos de botão numa linha", () => {
  for (const width of [360, 390, 768]) {
    for (const font of LABEL_FONTS) {
      test(`nenhum rótulo quebra em duas linhas @ ${width}px${font ? ` (${font})` : ""}`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.emulateMedia({ reducedMotion: "reduce" });
        const wrapped: string[] = [];
        for (const route of ROUTES) {
          await page.goto(route);
          await page.waitForLoadState("networkidle");
          if (font) {
            await page.addStyleTag({
              content: `:root { --font-sans: "${font}", sans-serif; } body { font-family: "${font}", sans-serif; }`,
            });
          }
          const found = await page.evaluate(() =>
            Array.from(
              document.querySelectorAll<HTMLElement>(
                "main .btn-label__text, .mobile-nav .btn-label__text",
              ),
            )
              .filter((label) => label.getBoundingClientRect().width > 0)
              .filter((label) => label.getClientRects().length > 0)
              .filter((label) => label.getBoundingClientRect().height > 30)
              .map((label) => label.textContent?.trim() ?? ""),
          );
          wrapped.push(...found.map((text) => `${route}: ${text}`));
        }
        expect(wrapped).toEqual([]);
      });
    }
  }
});

test.describe("INP de laboratório do modal e dos controles novos", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test("abrir, trocar de aba, fechar, hover do flutuante e etapas passam ≤ 200 ms com CPU 4×", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.route("**/*.glb", (route) => route.abort());
    await page.addInitScript(() => {
      const w = window as unknown as { __events: Array<[string, number]> };
      w.__events = [];
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          w.__events.push([entry.name, entry.duration]);
        }
      }).observe({
        type: "event",
        durationThreshold: 16,
        buffered: true,
      } as PerformanceObserverInit);
    });
    const client = await page.context().newCDPSession(page);
    await client.send("Emulation.setCPUThrottlingRate", { rate: 4 });

    await page.goto("/projetos");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(800);
    await page.getByRole("button", { name: /^Etapa 3:/ }).click();
    await page
      .locator('a.project-card__link[href="/projetos/garfo-paleteiro"]')
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.waitForTimeout(1_500);
    await page.getByRole("tab", { name: "Imagens" }).click();
    await page.waitForTimeout(600);
    await page.getByRole("tab", { name: "Modelo 3D" }).click();
    await page.waitForTimeout(600);
    await page.getByRole("button", { name: "Fechar" }).hover();
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: "Fechar" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 20_000 });
    const float = page.locator("a.whatsapp-float");
    const box = (await float.boundingBox())!;
    await page.mouse.move(box.x - 30, box.y + 10);
    await page.mouse.move(box.x + 10, box.y + 10, { steps: 5 });
    await page.waitForTimeout(500);
    await page.getByRole("link", { name: "Seja um cliente" }).first().click();
    await expect(page).toHaveURL(/\/seja-cliente$/);
    await page.waitForTimeout(1_200);
    await page.getByRole("button", { name: /^Etapa 2:/ }).click();
    await page.getByRole("button", { name: /^Etapa 3:/ }).click();
    await page.waitForTimeout(500);

    const events = await page.evaluate(
      () =>
        (window as unknown as { __events: Array<[string, number]> }).__events,
    );
    // Event Timing also reports pointerenter/leave/out; INP only considers
    // interaction events. Measuring all of them made a hover-driven
    // `pointerleave` fail the interaction budget without representing an INP.
    const interactionEvents = events.filter(([name]) =>
      ["pointerdown", "pointerup", "click", "keydown", "keyup"].includes(name),
    );
    expect(interactionEvents.length).toBeGreaterThan(0);
    const worst = interactionEvents.reduce(
      (max, [, duration]) => Math.max(max, duration),
      0,
    );
    const top = [...interactionEvents].sort((a, b) => b[1] - a[1]).slice(0, 6);
    console.log(
      `INP-LAB-S11 (CPU 4×): maior duração ${Math.round(worst)} ms em ${interactionEvents.length} interações; os seis maiores: ${JSON.stringify(top)}`,
    );
    expect(worst).toBeLessThanOrEqual(200);
    await client.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  });
});
