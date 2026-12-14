import { expect, test, type Page } from "@playwright/test";

/**
 * Sprint 10: hero photo, assembly on /projetos,
 * partnership scene, hover and route transition, with and without reduced
 * motion, touch and the lab INP.
 */

const HERO_FILE =
  /hero-(mobile|desktop)-(\d+)(?:\.[A-Za-z0-9_-]+)?\.(avif|webp)/;
const ANIMATED_ROUTES = ["/", "/projetos", "/seja-cliente"] as const;

/** Records every change of `data-route-phase` of <main>, from first paint. */
async function recordPhases(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __phases: string[] };
    w.__phases = [];
    const watch = () => {
      const main = document.querySelector("#conteudo");
      if (!main) {
        requestAnimationFrame(watch);
        return;
      }
      w.__phases.push(main.getAttribute("data-route-phase") ?? "");
      new MutationObserver(() =>
        w.__phases.push(main.getAttribute("data-route-phase") ?? ""),
      ).observe(main, {
        attributes: true,
        attributeFilter: ["data-route-phase"],
      });
    };
    watch();
  });
}

/** Reads the recorded phases. */
async function phases(page: Page): Promise<string[]> {
  return page.evaluate(
    () => (window as unknown as { __phases: string[] }).__phases,
  );
}

/** Parses the scale of a computed `matrix(a, b, c, d, e, f)`. */
function matrixScale(transform: string): { x: number; y: number } {
  if (transform === "none") return { x: 1, y: 1 };
  const parts = transform
    .replace(/^matrix\(|\)$/g, "")
    .split(",")
    .map(Number);
  return { x: parts[0], y: parts[3] };
}

test.describe("hero com foto", () => {
  test("só a rota / carrega os preloads do hero, um por recorte; todas levam os dados", async ({
    request,
  }) => {
    const home = await (await request.get("/")).text();
    const preloads =
      home.match(/<link rel="preload" as="image" type="image\/avif"[^>]*>/g) ??
      [];
    expect(preloads).toHaveLength(2);
    expect(preloads[0]).toContain('media="(max-width: 640px)"');
    expect(preloads[1]).toContain('media="(min-width: 641px)"');
    for (const tag of preloads) {
      expect(tag).toContain('fetchpriority="high"');
    }
    for (const route of ["/projetos", "/seja-cliente"]) {
      const html = await (await request.get(route)).text();
      expect(html).toContain('id="hero-images"');
      expect(html).not.toMatch(/preload" as="image" type="image\/avif"/);
    }
  });

  for (const start of ["/projetos", "/seja-cliente"]) {
    test(`a foto do hero aparece ao chegar em Início vindo de ${start}, sem recarregar`, async ({
      page,
    }) => {
      await page.goto(start);
      await page
        .getByRole("banner")
        .getByRole("link", { name: "Início", exact: true })
        .click();
      await expect(page).toHaveURL(/\/$/);
      const image = page.locator(".home-hero__image");
      await expect(image).toBeVisible();
      await expect
        .poll(() =>
          image.evaluate(
            (node: HTMLImageElement) => node.complete && node.naturalWidth > 0,
          ),
        )
        .toBe(true);
      expect(
        await image.evaluate((node: HTMLImageElement) => node.currentSrc),
      ).toMatch(HERO_FILE);
    });
  }

  for (const [width, crop] of [
    [360, "mobile"],
    [1280, "desktop"],
  ] as const) {
    test(`baixa uma única variante do hero em ${width}px, do recorte ${crop}`, async ({
      page,
    }) => {
      const files: string[] = [];
      page.on("request", (request) => {
        const match = HERO_FILE.exec(request.url());
        if (match) files.push(match[0]);
      });
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");
      await page.waitForLoadState("networkidle");
      expect(files).toHaveLength(1);
      expect(files[0]).toContain(`hero-${crop}-`);
      expect(files[0]).toMatch(/\.avif$/);
    });

    test(`o elemento LCP de / em ${width}px é a imagem do hero`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.addInitScript(() => {
        const w = window as unknown as { __lcp?: string };
        new PerformanceObserver((list) => {
          const entry = list.getEntries().at(-1) as
            (PerformanceEntry & { element?: Element }) | undefined;
          if (entry?.element) {
            w.__lcp = `${entry.element.tagName}.${entry.element.className}`;
          }
        }).observe({ type: "largest-contentful-paint", buffered: true });
      });
      await page.goto("/");
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(500);
      const lcp = await page.evaluate(
        () => (window as unknown as { __lcp?: string }).__lcp,
      );
      expect(lcp).toBe("IMG.home-hero__image");
    });
  }

  test("a home não tem a montagem 2.5D", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.locator(".asm").count()).toBe(0);
  });

  test("o rótulo do primeiro item é Início, sem Sobre", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Navegação principal" });
    await expect(nav.getByRole("link", { name: "Início" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(nav.getByRole("link", { name: "Sobre" })).toHaveCount(0);
  });

  for (const width of [360, 768, 1280, 1920]) {
    test(`contraste do texto do hero sobre a foto em ${width}px é ≥ 4,5:1`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("/");
      await page.waitForLoadState("networkidle");
      const targets = [".home-hero__title", ".home-hero__lede"];
      const worst: number[] = [];
      for (const selector of targets) {
        const full = (await page.locator(selector).boundingBox())!;
        expect(full).not.toBeNull();
        // The lede has a 3 px accent rule and 1.25 rem of padding before the text.
        const inset = selector === ".home-hero__lede" ? 24 : 0;
        const box = {
          x: full.x + inset,
          y: full.y,
          width: full.width - inset,
          height: full.height,
        };
        await page.addStyleTag({
          content: ".home-hero__copy { visibility: hidden !important; }",
        });
        await page.evaluate(
          () =>
            new Promise<void>((resolve) =>
              requestAnimationFrame(() =>
                requestAnimationFrame(() => resolve()),
              ),
            ),
        );
        const shot = await page.screenshot({
          clip: {
            x: Math.max(0, box!.x),
            y: Math.max(0, box!.y),
            width: Math.min(box!.width, width - Math.max(0, box!.x)),
            height: box!.height,
          },
        });
        const lightest = await page.evaluate(async (base64) => {
          const image = new Image();
          image.src = `data:image/png;base64,${base64}`;
          await image.decode();
          const canvas = document.createElement("canvas");
          canvas.width = image.width;
          canvas.height = image.height;
          const context = canvas.getContext("2d")!;
          context.drawImage(image, 0, 0);
          const { data } = context.getImageData(
            0,
            0,
            canvas.width,
            canvas.height,
          );
          const channel = (value: number) => {
            const c = value / 255;
            return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
          };
          let max = 0;
          for (let index = 0; index < data.length; index += 4) {
            const luminance =
              0.2126 * channel(data[index]) +
              0.7152 * channel(data[index + 1]) +
              0.0722 * channel(data[index + 2]);
            if (luminance > max) max = luminance;
          }
          return max;
        }, shot.toString("base64"));
        await page.reload();
        await page.waitForLoadState("networkidle");
        worst.push(lightest);
      }
      const text = await page
        .locator(".home-hero__title")
        .evaluate((element) => getComputedStyle(element).color);
      const [r, g, b] = text.match(/\d+/g)!.map(Number);
      const lin = (v: number) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      };
      const textLuminance = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
      const ratios = worst.map(
        (luminance) => (textLuminance + 0.05) / (luminance + 0.05),
      );
      console.log(
        `CONTRASTE hero ${width}px: título ${ratios[0].toFixed(2)}:1, texto ${ratios[1].toFixed(2)}:1`,
      );
      for (const ratio of ratios) expect(ratio).toBeGreaterThanOrEqual(4.5);
    });
  }
});

test.describe("montagem 2.5D em /projetos", () => {
  test("fica no cabeçalho, à direita do texto, com etapas e ações, e o ciclo de vida fixo na coluna do texto", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/projetos");
    const scene = page.locator(".page-header__scene .asm");
    await expect(scene).toBeVisible();
    const text = await page.locator(".page-header__text").boundingBox();
    const art = await scene.boundingBox();
    expect(art!.x).toBeGreaterThan(text!.x + text!.width - 1);
    await expect(
      scene
        .getByRole("list", { name: "Etapas da montagem" })
        .getByRole("button"),
    ).toHaveCount(6);
    const bar = (await scene.locator(".ps-bar").boundingBox())!;
    const card = (await scene.locator(".asm-stage").boundingBox())!;
    expect(bar.y + bar.height).toBeLessThanOrEqual(card.y + 1);
    expect(card.width / card.height).toBeGreaterThanOrEqual(1.5);
    await expect(scene.getByRole("button", { name: "Repetir" })).toBeVisible();
    await expect(page.locator(".page-header .ps-panel")).toHaveCount(0);
    await expect(page.locator(".page-header .lede")).toHaveText(
      "Conheça os projetos mecânicos desenvolvidos pela Engendrar. Explore modelos 3D, detalhamentos técnicos e soluções desenvolvidas para atender diferentes necessidades.",
    );
    const cycle = page.locator(".page-header__text .project-lifecycle");
    await expect(
      cycle.getByRole("heading", {
        name: "Ciclo de vida de um projeto mecânico",
      }),
    ).toBeVisible();
    await expect(cycle.getByRole("listitem")).toHaveText([
      /Modelagem 3D\s*Peças e conjuntos mecânicos\./,
      /Detalhamento técnico e BOM\s*Desenhos e listas de materiais\./,
      /Documentação para fabricação\s*Arquivos de fabricação e instruções de montagem\./,
    ]);
    const cycleBox = (await cycle.boundingBox())!;
    expect(cycleBox.x + cycleBox.width).toBeLessThanOrEqual(art!.x);
  });

  for (const [width, height] of [
    [1280, 900],
    [1920, 1080],
    [390, 844],
  ] as const) {
    test(`a seção de escopo deixa os cards para a rolagem, com o cabeçalho no padrão (${width}x${height})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/projetos");
      const grid = page.locator(".projects");
      await expect(page.locator(".project-card").first()).toBeAttached();
      const top = await grid.evaluate(
        (node) => node.getBoundingClientRect().top,
      );
      expect(top).toBeGreaterThanOrEqual(height - 1);
      const scope = page.locator(".project-scope");
      await expect(
        scope.getByRole("heading", {
          level: 2,
          name: "Do modelo 3D à fabricação",
        }),
      ).toBeAttached();
      await expect(scope.locator(".project-scope__list > li")).toHaveCount(4);
      if (width >= 1024) {
        const header = await page
          .locator(".page-header")
          .evaluate((node) => node.getBoundingClientRect().bottom);
        expect(header).toBeLessThan(height);
      }
      await page.getByRole("link", { name: "Ver os projetos" }).click();
      await expect(page.locator(".project-card").first()).toBeInViewport();
    });
  }

  test("só monta quando metade da cena entra na tela (360px)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/projetos");
    const stage = page.locator(".asm-stage");
    await page.waitForTimeout(1_500);
    await expect(stage).toHaveAttribute("data-step", "0");
    await stage.scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, 200));
    await expect(stage).toHaveAttribute("data-step", "6", { timeout: 20_000 });
    await expect(page.locator(".asm-sheet")).toHaveCSS("opacity", "1");
  });

  test("com movimento reduzido abre na folha de documentação e sem autoplay", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/projetos");
    await expect(page.locator(".asm-stage")).toHaveAttribute("data-step", "6");
    await expect(page.locator(".asm-sheet")).toHaveCSS("opacity", "1");
  });
});

test.describe("cena da parceria em /seja-cliente", () => {
  test("fica à direita do texto, com legenda e controles acima do card (1280px)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/seja-cliente");
    const scene = page.getByRole("region", {
      name: "Como funciona a parceria",
    });
    await expect(scene).toBeVisible();
    const text = await page.locator(".page-header__text").boundingBox();
    const art = await scene.boundingBox();
    expect(art!.x).toBeGreaterThanOrEqual(text!.x + text!.width);
    const stage = (await scene.locator(".ps-stage").boundingBox())!;
    const bar = (await scene.locator(".ps-bar").boundingBox())!;
    const legend = (await scene.locator(".ps-legend").boundingBox())!;
    expect(bar.y + bar.height).toBeLessThanOrEqual(stage.y + 1);
    expect(legend.y + legend.height).toBeLessThanOrEqual(stage.y + 1);
    expect(stage.width / stage.height).toBeGreaterThanOrEqual(1.5);
    const form = await page.locator("form.lead-form").boundingBox();
    expect(form!.y).toBeGreaterThan(art!.y + art!.height - 1);
    await expect(
      scene
        .getByRole("list", { name: "Etapas da parceria" })
        .getByRole("button"),
    ).toHaveCount(4);
    for (const name of ["Sua empresa", "Demanda técnica", "Engendrar"]) {
      await expect(scene.locator(".ps-tag", { hasText: name })).toHaveCount(1);
    }
    const panel = page.locator(".page-header__text .ps-panel");
    await expect(panel).toBeVisible();
    const panelBox = (await panel.boundingBox())!;
    expect(panelBox.x).toBeLessThan(art!.x);
  });

  test("depois do texto, da barra e do card vêm o painel e o formulário (360px)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto("/seja-cliente");
    const stage = page.locator(".ps-stage");
    await expect(stage).toBeVisible();
    const lede = (await page.locator(".page-header .lede").boundingBox())!;
    const bar = (await page.locator(".ps-bar").boundingBox())!;
    const art = (await stage.boundingBox())!;
    const panel = (await page.locator(".ps-panel").boundingBox())!;
    const form = (await page.locator("form.lead-form").boundingBox())!;
    expect(bar.y).toBeGreaterThanOrEqual(lede.y + lede.height - 1);
    expect(art.y).toBeGreaterThanOrEqual(bar.y + bar.height - 1);
    expect(panel.y).toBeGreaterThanOrEqual(art.y + art.height - 1);
    expect(form.y).toBeGreaterThan(panel.y + panel.height);
    expect(art.height).toBeLessThanOrEqual(780 * 0.6 + 1);
  });

  test("o autoplay termina resolvido na etapa 4 e nada continua se mexendo", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/seja-cliente");
    const last = page.getByRole("button", { name: /^Etapa 4:/ });
    await expect(last).toHaveAttribute("aria-current", "step", {
      timeout: 25_000,
    });
    await expect(page.locator(".ps-svg")).toHaveAttribute(
      "data-status",
      "solved",
    );
    const snapshot = () =>
      page.evaluate(() =>
        Array.from(document.querySelectorAll(".ps-svg *"))
          .map((node) => node.getAttribute("style") ?? "")
          .join("|"),
      );
    await page.waitForTimeout(2_200);
    const before = await snapshot();
    await page.waitForTimeout(1_000);
    expect(await snapshot()).toBe(before);
    expect(
      await page
        .locator(".ps-pkg")
        .evaluateAll((nodes) =>
          nodes.every((node) => getComputedStyle(node).visibility === "hidden"),
        ),
    ).toBe(true);
  });

  test("o link Ir para o formulário leva o foco ao CNPJ", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/seja-cliente");
    await page.getByRole("link", { name: "Ir para o formulário" }).click();
    await expect(page.getByLabel("CNPJ")).toBeFocused();
  });

  test("setas do teclado trocam de etapa e o painel anuncia só ações do usuário", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/seja-cliente");
    await page.getByRole("button", { name: /^Etapa 2:/ }).click();
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: "Você repassa a demanda técnica",
      }),
    ).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: "A Engendrar desenvolve a solução",
      }),
    ).toBeVisible();
    await expect(page.locator(".ps").getByRole("status")).toHaveText(
      "Etapa 3 de 4: A Engendrar desenvolve a solução",
    );
  });

  test("com movimento reduzido abre na etapa 4, resolvida e estática", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/seja-cliente");
    await expect(
      page.getByRole("button", { name: /^Etapa 4:/ }),
    ).toHaveAttribute("aria-current", "step");
    await expect(page.locator(".ps-svg")).toHaveAttribute(
      "data-status",
      "solved",
    );
    const solved = page.locator(".ps-badge--solved");
    await expect(solved).toHaveCSS("visibility", "visible");
    await page.getByRole("button", { name: /^Etapa 1:/ }).click();
    await expect(solved).toHaveCSS("visibility", "hidden");
    await expect(page.locator(".ps-badge--problem")).toHaveCSS(
      "visibility",
      "visible",
    );
  });
});

test.describe("hover dos botões", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test("o preenchimento entra pelo lado do cursor e o rótulo troca de cor", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    const button = page.locator(".site-header__cta");
    const box = (await button.boundingBox())!;
    const fill = button.locator(".btn-fx__fill");
    const clone = button.locator(".btn-label__clone");
    await page.mouse.move(box.x - 20, box.y + box.height / 2);
    await page.mouse.move(box.x + 2, box.y + box.height / 2, { steps: 2 });
    await page.waitForTimeout(450);
    const entered = await fill.evaluate((node) => {
      const style = getComputedStyle(node);
      return { transform: style.transform, origin: style.transformOrigin };
    });
    expect(matrixScale(entered.transform).x).toBeCloseTo(1, 1);
    expect(entered.origin.startsWith("0px")).toBe(true);
    expect(await clone.evaluate((n) => getComputedStyle(n).color)).toBe(
      "rgb(244, 244, 242)",
    );
    expect(
      await fill.evaluate((n) => getComputedStyle(n).backgroundColor),
    ).toBe("rgb(17, 22, 27)");

    await page.mouse.move(box.x + box.width + 30, box.y + box.height / 2, {
      steps: 4,
    });
    await page.waitForTimeout(400);
    expect(
      matrixScale(await fill.evaluate((n) => getComputedStyle(n).transform)).x,
    ).toBeCloseTo(0, 1);
  });

  test("entrar e sair rápido cinco vezes termina em repouso", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    const button = page.locator(".site-header__cta");
    const box = (await button.boundingBox())!;
    const cy = box.y + box.height / 2;
    for (let index = 0; index < 5; index += 1) {
      await page.mouse.move(box.x + box.width / 2, cy);
      await page.mouse.move(box.x + box.width / 2, box.y + box.height + 40);
    }
    await page.waitForTimeout(500);
    const state = await button.evaluate((node) => {
      const scale = (selector: string) =>
        getComputedStyle(node.querySelector(selector)!).transform;
      return {
        fill: scale(".btn-fx__fill"),
        text: scale(".btn-label__text"),
        clone: scale(".btn-label__clone"),
      };
    });
    const fill = matrixScale(state.fill);
    expect(Math.min(fill.x, fill.y)).toBeCloseTo(0, 1);
    expect(state.text === "none" || state.text.endsWith(", 0, 0)")).toBe(true);
    expect(await button.getByRole("link").count()).toBe(0);
  });

  test("o nome acessível do botão aparece uma só vez", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("link", { name: "Solicitar orçamento" }),
    ).toHaveCount(1);
  });

  test("o foco do teclado mostra o estado de destino com contorno visível", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    const button = page.locator(".site-header__cta");
    await button.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await page.waitForTimeout(450);
    await expect(button).toBeFocused();
    const fill = button.locator(".btn-fx__fill");
    expect(
      matrixScale(await fill.evaluate((n) => getComputedStyle(n).transform)).x,
    ).toBeCloseTo(1, 1);
    expect(await button.evaluate((n) => getComputedStyle(n).outlineStyle)).toBe(
      "solid",
    );
  });

  test("com movimento reduzido a cor troca na hora, sem camadas", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    expect(
      await page.evaluate(() => document.documentElement.dataset.fx),
    ).toBeUndefined();
    const button = page.locator(".site-header__cta");
    const box = (await button.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(100);
    expect(
      await button.evaluate((n) => getComputedStyle(n).backgroundColor),
    ).toBe("rgb(17, 22, 27)");
    expect(
      matrixScale(
        await button
          .locator(".btn-fx__fill")
          .evaluate((n) => getComputedStyle(n).transform),
      ).x,
    ).toBeCloseTo(0, 1);
  });
});

test.describe("hover não gruda em tela de toque", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });

  test("tocar num botão não deixa preenchimento de hover", async ({ page }) => {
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
    const button = page.locator(".home-hero .btn-primary");
    await button.tap();
    await page.waitForTimeout(500);
    const fill = button.locator(".btn-fx__fill");
    const scale = matrixScale(
      await fill.evaluate((n) => getComputedStyle(n).transform),
    );
    expect(Math.min(scale.x, scale.y)).toBeCloseTo(0, 1);
  });
});

test.describe("transição de rota", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test("o primeiro carregamento nunca anima a página", async ({ page }) => {
    await recordPhases(page);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    for (const route of ANIMATED_ROUTES) {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      expect(new Set(await phases(page))).toEqual(new Set(["idle"]));
    }
  });

  test("esmaece, troca, entra e termina em até 1 s, no topo e com foco no main", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    await page.evaluate(() => window.scrollTo(0, 600));
    const result = await page.evaluate(async () => {
      const main = document.querySelector("#conteudo")!;
      const first = main.firstElementChild!;
      const seen: Array<{ t: number; phase: string; path: string }> = [];
      const start = performance.now();
      const link = Array.from(
        document.querySelectorAll<HTMLAnchorElement>(".site-nav__link"),
      ).find((a) => a.textContent?.includes("Projetos"))!;
      link.click();
      let faded = 0;
      for (let tick = 0; tick < 150; tick += 1) {
        const phase = main.getAttribute("data-route-phase") ?? "";
        const t = Math.round(performance.now() - start);
        if (seen.at(-1)?.phase !== phase) {
          seen.push({ t, phase, path: location.pathname });
        }
        const opacity = Number(getComputedStyle(first).opacity);
        if (opacity < 0.1 && !faded) faded = t;
        if (phase === "idle" && tick > 3) break;
        await new Promise((resolve) => setTimeout(resolve, 8));
      }
      return {
        seen,
        faded,
        total: Math.round(performance.now() - start),
        scrollY: Math.round(window.scrollY),
        focus: document.activeElement?.id,
        path: location.pathname,
      };
    });
    console.log(`TRANSICAO: ${JSON.stringify(result)}`);
    expect(
      result.seen
        .map((entry) => entry.phase)
        .filter((phase, index) => !(index === 0 && phase === "idle")),
    ).toEqual(["leaving", "arriving", "idle"]);
    expect(result.faded).toBeGreaterThan(0);
    expect(result.faded).toBeLessThanOrEqual(300);
    // The 8 ms polling loop can round a 1,000 ms timeline to the next sample;
    // allow one scheduling slice without changing the product target.
    expect(result.total).toBeLessThanOrEqual(1_050);
    expect(result.path).toBe("/projetos");
    expect(result.scrollY).toBe(0);
    expect(result.focus).toBe("conteudo");
  });

  test("uma navegação durante a transição termina no destino mais recente, com a página visível e no lugar", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.goto("/");
    await page.getByRole("link", { name: "Projetos" }).first().click();
    await page.waitForTimeout(60);
    await page.getByRole("link", { name: "Seja um cliente" }).first().click();
    await expect(page).toHaveURL(/\/seja-cliente$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Seja um cliente" }),
    ).toBeVisible();
    await expect(page.locator("#conteudo")).toHaveAttribute(
      "data-route-phase",
      "idle",
      { timeout: 3_000 },
    );
    for (const section of await page.locator("#conteudo > *").all()) {
      const style = await section.evaluate((n) => {
        const computed = getComputedStyle(n);
        return { opacity: computed.opacity, transform: computed.transform };
      });
      expect(style).toEqual({ opacity: "1", transform: "none" });
    }
    expect(errors.filter((message) => !/favicon/i.test(message))).toEqual([]);
  });

  test("abrir e fechar o modal de um projeto não dispara a transição", async ({
    page,
  }) => {
    await recordPhases(page);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/projetos");
    const card = page
      .getByRole("link", { name: /Abrir detalhes do projeto/ })
      .first();
    await card.scrollIntoViewIfNeeded();
    await card.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole("heading", { level: 2 }).first(),
    ).toBeVisible();
    await dialog.getByRole("button", { name: /Fechar/ }).click();
    await expect(dialog).toBeHidden();
    expect(new Set(await phases(page))).toEqual(new Set(["idle"]));
  });

  test("com movimento reduzido troca a rota sem animar", async ({ page }) => {
    await recordPhases(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.getByRole("link", { name: "Projetos" }).first().click();
    await expect(page).toHaveURL(/\/projetos$/);
    await expect(page.locator("#conteudo")).toBeFocused();
    expect(new Set(await phases(page))).toEqual(new Set(["idle"]));
  });
});

test.describe("INP de laboratório com CPU 4×", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test("nenhuma interação de hover, clique, etapa ou navegação passa de 200 ms", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ reducedMotion: "no-preference" });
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

    await page.goto("/");
    await page.waitForLoadState("networkidle");
    const cta = page.locator(".site-header__cta");
    const box = (await cta.boundingBox())!;
    await page.mouse.move(box.x + 4, box.y + 10);
    await page.mouse.move(box.x + box.width - 4, box.y + 10, { steps: 6 });
    await page.mouse.move(box.x + box.width + 60, box.y + 10, { steps: 6 });
    await page.getByRole("link", { name: "Projetos" }).first().click();
    await expect(page).toHaveURL(/\/projetos$/);
    await page.waitForTimeout(900);
    await page.getByRole("button", { name: /Etapa 3: Nervura/ }).click();
    await page
      .getByRole("button", { name: /Etapa 5: Vista explodida/ })
      .click();
    await page.getByRole("link", { name: "Seja um cliente" }).first().click();
    await expect(page).toHaveURL(/\/seja-cliente$/);
    await page.waitForTimeout(1_200);
    await page.getByRole("button", { name: /^Etapa 3:/ }).click();
    await page.getByRole("button", { name: "Repetir" }).click();
    await page.waitForTimeout(500);

    const events = await page.evaluate(
      () =>
        (window as unknown as { __events: Array<[string, number]> }).__events,
    );
    const worst = events.reduce(
      (max, [, duration]) => Math.max(max, duration),
      0,
    );
    console.log(
      `INP-LAB (CPU 4×): maior duração ${Math.round(worst)} ms em ${events.length} eventos: ${JSON.stringify(events.slice(0, 12))}`,
    );
    expect(worst).toBeLessThanOrEqual(200);
    await client.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  });
});

test.describe("teclado, zoom e reflow nas três páginas alteradas", () => {
  test("Tab percorre o stepper e os controles da cena e Enter troca de etapa", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/seja-cliente");
    await page.getByRole("button", { name: /^Etapa 1:/ }).focus();
    const order: string[] = [];
    for (let index = 0; index < 5; index += 1) {
      order.push(
        await page.evaluate(
          () =>
            document.activeElement?.getAttribute("aria-label") ??
            document.activeElement
              ?.querySelector(".btn-label__text")
              ?.textContent?.trim() ??
            document.activeElement?.textContent?.trim() ??
            "",
        ),
      );
      await page.keyboard.press("Tab");
    }
    expect(order.slice(0, 4).map((label) => label.slice(0, 7))).toEqual([
      "Etapa 1",
      "Etapa 2",
      "Etapa 3",
      "Etapa 4",
    ]);
    expect(order.slice(4)).toEqual(["Repetir"]);
    await expect(
      page.getByRole("link", { name: "Ir para o formulário" }),
    ).toBeVisible();
    await page.getByRole("button", { name: /^Etapa 3:/ }).focus();
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: "A Engendrar desenvolve a solução",
      }),
    ).toBeVisible();
  });

  test("a montagem de /projetos também se opera pelo teclado", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/projetos");
    await page
      .getByRole("button", { name: /Etapa 2: Suporte para fixação/ })
      .focus();
    await page.keyboard.press("Enter");
    await expect(page.locator(".asm-stage")).toHaveAttribute("data-step", "2");
    await page.keyboard.press("ArrowRight");
    await expect(page.locator(".asm-stage")).toHaveAttribute("data-step", "3");
    await expect(
      page.getByRole("button", { name: /^Etapa 3: Nervura/ }),
    ).toHaveAttribute("aria-current", "step");
  });

  for (const route of ANIMATED_ROUTES) {
    test(`zoom de 200% (640 px de largura) sem overflow em ${route}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 640, height: 450 });
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});
