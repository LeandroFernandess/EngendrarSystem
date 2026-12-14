import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * Sprint 12: the hover leaves no trace of the resting
 * state (boxes and pixels, every variant, also on dark and accent bands) and
 * the assembly of /projetos has no centerline and ends on its drawing sheet.
 */

const ROUTES: { route: string; minimum: number }[] = [
  { route: "/", minimum: 7 },
  { route: "/seja-cliente", minimum: 5 },
  { route: "/projetos", minimum: 4 },
];
/** Largest distance, per channel, of an edge pixel from a fill/outside blend. */
const EDGE_LIMIT = 4;
const BUTTONS =
  ".btn-primary, .btn-outline, .btn-dark, .btn-whatsapp, .whatsapp-float";

type Rgb = [number, number, number];

interface Decoded {
  w: number;
  h: number;
  data: number[];
}

/** Decodes a PNG into RGBA bytes on a blank page, which has no CSP. */
async function decode(scratch: Page, png: Buffer): Promise<Decoded> {
  return scratch.evaluate(async (b64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${b64}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, image.width, image.height);
    return { w: image.width, h: image.height, data: Array.from(pixels.data) };
  }, png.toString("base64"));
}

/** Parses `rgb(r, g, b)` or `rgba(r, g, b, a)`. */
function parseRgb(color: string): Rgb {
  const match = /rgba?\(([^)]+)\)/.exec(color)!;
  const [r, g, b] = match[1].split(",").map((part) => Number(part.trim()));
  return [r, g, b];
}

/** Largest per-channel difference between two colors. */
function distance(a: Rgb, b: Rgb): number {
  return Math.max(
    Math.abs(a[0] - b[0]),
    Math.abs(a[1] - b[1]),
    Math.abs(a[2] - b[2]),
  );
}

interface Shape {
  cx: number;
  cy: number;
  halfW: number;
  halfH: number;
  radius: number;
}

/** Signed distance to a rounded rectangle: negative inside. */
function sdf(shape: Shape, x: number, y: number): number {
  const qx = Math.abs(x - shape.cx) - (shape.halfW - shape.radius);
  const qy = Math.abs(y - shape.cy) - (shape.halfH - shape.radius);
  return (
    Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) +
    Math.min(Math.max(qx, qy), 0) -
    shape.radius
  );
}

interface SweepResult {
  interior: number;
  interiorOff: number;
  edge: number;
  worstEdge: number;
}

/**
 * Looks at every pixel of a hovered button, with the rolling copy hidden:
 * the interior must be the fill color, and each antialiased edge pixel must
 * be a blend of the fill and the color just outside (a pixel of the resting
 * color is off that line).
 */
async function sweepPixels(
  page: Page,
  scratch: Page,
  button: Locator,
  options: { ring: boolean },
): Promise<SweepResult> {
  const info = await button.evaluate((node) => {
    const rect = node.getBoundingClientRect();
    const style = getComputedStyle(node);
    const fill = getComputedStyle(node.querySelector(".btn-fx__fill")!);
    const radius = style.borderTopLeftRadius;
    const smaller = Math.min(rect.width, rect.height);
    const px = radius.endsWith("%")
      ? (parseFloat(radius) / 100) * smaller
      : parseFloat(radius);
    return {
      x: rect.x,
      y: rect.y,
      w: rect.width,
      h: rect.height,
      radius: Math.min(px, smaller / 2),
      fill: fill.backgroundColor,
    };
  });
  const margin = 6;
  const clip = {
    x: Math.floor(info.x) - margin,
    y: Math.floor(info.y) - margin,
    width: Math.ceil(info.w) + 2 * margin,
    height: Math.ceil(info.h) + 2 * margin,
  };
  await button.evaluate((node) => {
    (node.querySelector(".btn-label__clone") as HTMLElement).style.visibility =
      "hidden";
  });
  const image = await decode(scratch, await page.screenshot({ clip }));
  await button.evaluate((node) => {
    (node.querySelector(".btn-label__clone") as HTMLElement).style.visibility =
      "";
  });
  const fill = parseRgb(info.fill);
  const shape: Shape = {
    cx: info.x + info.w / 2 - clip.x,
    cy: info.y + info.h / 2 - clip.y,
    halfW: info.w / 2,
    halfH: info.h / 2,
    radius: info.radius,
  };
  const at = (x: number, y: number): Rgb => {
    const ix = Math.min(Math.max(Math.round(x - 0.5), 0), image.w - 1);
    const iy = Math.min(Math.max(Math.round(y - 0.5), 0), image.h - 1);
    const offset = (iy * image.w + ix) * 4;
    return [image.data[offset], image.data[offset + 1], image.data[offset + 2]];
  };
  const result: SweepResult = {
    interior: 0,
    interiorOff: 0,
    edge: 0,
    worstEdge: 0,
  };
  const deep = options.ring ? 3.5 : 1.5;
  for (let j = 0; j < image.h; j += 1) {
    for (let i = 0; i < image.w; i += 1) {
      const x = i + 0.5;
      const y = j + 0.5;
      const depth = -sdf(shape, x, y);
      const color = at(x, y);
      if (depth >= deep + 1) {
        result.interior += 1;
        if (distance(color, fill) > 3) result.interiorOff += 1;
      } else if (!options.ring && depth >= 0.5 && depth <= 1.5) {
        const step = 0.25;
        const gx =
          (sdf(shape, x + step, y) - sdf(shape, x - step, y)) / (2 * step);
        const gy =
          (sdf(shape, x, y + step) - sdf(shape, x, y - step)) / (2 * step);
        const length = Math.hypot(gx, gy) || 1;
        const reach = depth + 2.5;
        const outside = at(
          x + (gx / length) * reach,
          y + (gy / length) * reach,
        );
        const span = distance(fill, outside);
        if (span < 24) continue;
        const dot =
          (color[0] - outside[0]) * (fill[0] - outside[0]) +
          (color[1] - outside[1]) * (fill[1] - outside[1]) +
          (color[2] - outside[2]) * (fill[2] - outside[2]);
        const norm =
          (fill[0] - outside[0]) ** 2 +
          (fill[1] - outside[1]) ** 2 +
          (fill[2] - outside[2]) ** 2;
        const t = Math.min(Math.max(dot / norm, 0), 1);
        const expected: Rgb = [
          outside[0] + t * (fill[0] - outside[0]),
          outside[1] + t * (fill[1] - outside[1]),
          outside[2] + t * (fill[2] - outside[2]),
        ];
        const residual = distance(color, expected);
        result.edge += 1;
        result.worstEdge = Math.max(result.worstEdge, residual);
      }
    }
  }
  return result;
}

/** Moves the cursor into a button from its left side, then waits for the hover. */
async function hover(page: Page, button: Locator) {
  await button.scrollIntoViewIfNeeded();
  const box = (await button.boundingBox())!;
  await page.mouse.move(box.x - 24, box.y + box.height / 2);
  await page.mouse.move(box.x + 4, box.y + box.height / 2, { steps: 3 });
  await page.waitForTimeout(650);
}

/** Reads the geometry the hover must leave: text out of the window, copy in. */
function geometry(button: Locator) {
  return button.evaluate((node) => {
    const label = node.querySelector(".btn-label")!.getBoundingClientRect();
    const text = node
      .querySelector(".btn-label__text")!
      .getBoundingClientRect();
    const clone = node
      .querySelector(".btn-label__clone")!
      .getBoundingClientRect();
    const fill = node.querySelector(".btn-fx__fill")!;
    const matrix = new DOMMatrixReadOnly(getComputedStyle(fill).transform);
    return {
      textBelowTop: label.top - text.bottom,
      textAboveBottom: text.top - label.bottom,
      cloneTop: clone.top - label.top,
      cloneBottom: clone.bottom - label.bottom,
      textTop: text.top - label.top,
      scaleX: matrix.a,
      scaleY: matrix.d,
      filled: node.hasAttribute("data-filled"),
      background: getComputedStyle(node).backgroundColor,
      fillColor: getComputedStyle(fill).backgroundColor,
    };
  });
}

test.describe("hover sem resíduo do estado de repouso", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  for (const { route, minimum } of ROUTES) {
    test(`caixas e pixels em ${route}: nada do repouso fica à vista em nenhum botão`, async ({
      page,
      context,
    }) => {
      test.setTimeout(180_000);
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.route("**/*.glb", (request) => request.abort());
      const scratch = await context.newPage();
      const problems: string[] = [];
      const log: string[] = [];
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      const total = await page.locator(BUTTONS).count();
      let tested = 0;
      for (let index = 0; index < total; index += 1) {
        const button = page.locator(BUTTONS).nth(index);
        if (!(await button.isVisible())) continue;
        const name = await button.evaluate((node) => {
          const band = node.closest(".on-accent")
            ? "accent"
            : node.closest(".on-dark")
              ? "dark"
              : "light";
          const text = node.textContent || node.getAttribute("aria-label");
          return `${node.className.split(" ")[0]} "${(text ?? "").trim().slice(0, 24)}" [${band}]`;
        });
        const label = `${route} ${name}`;
        await hover(page, button);
        const covered = await button.evaluate((node) => {
          const rect = node.getBoundingClientRect();
          const top = document.elementFromPoint(
            rect.x + rect.width / 2,
            rect.y + rect.height / 2,
          );
          return !node.contains(top);
        });
        if (covered) {
          problems.push(`${label}: coberto por outro elemento`);
          continue;
        }
        tested += 1;
        const state = await geometry(button);
        if (state.textBelowTop < -0.5)
          problems.push(
            `${label}: texto antigo ${(-state.textBelowTop).toFixed(1)} px dentro da janela`,
          );
        if (Math.abs(state.cloneTop) > 0.5 || Math.abs(state.cloneBottom) > 0.5)
          problems.push(`${label}: cópia fora da janela`);
        if (state.scaleX < 0.99 || state.scaleY < 0.99)
          problems.push(`${label}: preenchimento incompleto`);
        if (!state.filled) problems.push(`${label}: sem data-filled`);
        if (state.background !== state.fillColor)
          problems.push(
            `${label}: fundo ${state.background} ≠ preenchimento ${state.fillColor}`,
          );
        const ring = await button.evaluate(
          (node) =>
            node.matches(".btn-dark") && node.closest(".on-accent") !== null,
        );
        const sweep = await sweepPixels(page, scratch, button, { ring });
        if (sweep.interiorOff > 0)
          problems.push(
            `${label}: ${sweep.interiorOff} de ${sweep.interior} pixels do interior fora da cor do preenchimento`,
          );
        if (sweep.worstEdge > EDGE_LIMIT)
          problems.push(
            `${label}: borda com pixel a ${sweep.worstEdge.toFixed(1)} do tom do preenchimento`,
          );
        log.push(
          `${name} borda ${sweep.worstEdge.toFixed(1)} (${sweep.edge} px)`,
        );
        const after = (await button.boundingBox())!;
        await page.mouse.move(after.x - 60, after.y - 60, { steps: 2 });
        await page.waitForTimeout(450);
        const rest = await geometry(button);
        if (rest.filled) problems.push(`${label}: data-filled ficou ao sair`);
        if (rest.scaleX > 0.05 && rest.scaleY > 0.05)
          problems.push(`${label}: preenchimento não recolheu`);
        if (Math.abs(rest.textTop) > 0.5)
          problems.push(`${label}: texto não voltou à janela`);
      }
      console.log(`${route}: ${tested} botões\n ${log.join("\n ")}`);
      expect(
        tested,
        `${route}: botões testados ${tested}, esperados ≥ ${minimum}`,
      ).toBeGreaterThanOrEqual(minimum);
      expect(problems).toEqual([]);
      await scratch.close();
    });
  }

  test("a varredura enxerga o fio: sem o preenchimento cobrindo a borda ele passa do limite", async ({
    page,
    context,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const scratch = await context.newPage();
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    const button = page.locator("a.site-header__cta");
    await hover(page, button);
    const covered = await sweepPixels(page, scratch, button, { ring: false });
    await button.evaluate((node) => node.removeAttribute("data-filled"));
    const bare = await sweepPixels(page, scratch, button, { ring: false });
    console.log(
      "fio: coberto",
      covered.worstEdge,
      "descoberto",
      bare.worstEdge,
    );
    expect(covered.worstEdge).toBeLessThanOrEqual(EDGE_LIMIT);
    expect(bare.worstEdge).toBeGreaterThan(EDGE_LIMIT);
    await scratch.close();
  });
});

test.describe("montagem sem linha de centro", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test("na etapa 5 a vista explodida numera os seis itens com nome e quantidade, e a etapa 6 mostra a folha", async ({
    page,
  }) => {
    await page.goto("/projetos");
    const stage = page.locator(".asm-stage");
    await stage.scrollIntoViewIfNeeded();
    await page
      .getByRole("button", { name: /^Etapa 5: Vista explodida/ })
      .click();
    await expect(stage).toHaveAttribute("data-step", "5");
    await expect(page.locator(".asm-balloons")).toHaveCSS("opacity", "1", {
      timeout: 4_000,
    });
    await expect(page.locator(".asm-balloon")).toHaveCount(6);
    await expect(page.locator(".asm-centerline")).toHaveCount(0);
    const legend = page.getByRole("table", {
      name: "Lista de materiais da vista explodida",
    });
    await expect(legend).toBeVisible();
    await expect(legend.locator("tbody tr")).toHaveCount(6);
    await expect(legend).toContainText("DIN 933 - M20 - 2,5 - 55");
    await page
      .getByRole("button", { name: /^Etapa 6: Documentação técnica/ })
      .click();
    await expect(page.locator(".asm-sheet")).toHaveCSS("opacity", "1", {
      timeout: 4_000,
    });
    await expect(page.locator(".asm-sheet")).toContainText("CHAPA DE APOIO");
  });
});

test.describe("INP de laboratório de Início → projeto e do hover", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("tocar num projeto de Início até o modal completo e passar o mouse nos botões passam ≤ 200 ms com CPU 4×", async ({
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

    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(800);
    await page
      .getByRole("heading", { name: "Projetos desenvolvidos" })
      .scrollIntoViewIfNeeded();
    const link = page.locator("a.featured-project").first();
    const startedAt = Date.now();
    await link.tap();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.locator("#conteudo")).toHaveAttribute(
      "data-route-phase",
      "idle",
      { timeout: 10_000 },
    );
    const toModal = Date.now() - startedAt;
    await page.waitForTimeout(800);
    await page.getByRole("button", { name: "Fechar" }).tap();
    await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 20_000 });

    const events = await page.evaluate(
      () =>
        (window as unknown as { __events: Array<[string, number]> }).__events,
    );
    // Event Timing also reports pointerenter/leave/out; INP only considers
    // interaction events. Keep this budget aligned with the interaction it
    // claims to measure.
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
      `INP-LAB-S12 (CPU 4×, 390×844): toque até o modal completo ${toModal} ms; maior duração de interação ${Math.round(worst)} ms em ${interactionEvents.length} interações; os seis maiores: ${JSON.stringify(top)}`,
    );
    expect(worst).toBeLessThanOrEqual(200);
    await client.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  });

  test("o hover dos botões de desktop passa ≤ 200 ms com CPU 4×", async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();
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
    const client = await context.newCDPSession(page);
    await client.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(800);
    const count = await page.locator(BUTTONS).count();
    for (let index = 0; index < count; index += 1) {
      const button = page.locator(BUTTONS).nth(index);
      if (!(await button.isVisible())) continue;
      await hover(page, button);
    }
    const events = await page.evaluate(
      () =>
        (window as unknown as { __events: Array<[string, number]> }).__events,
    );
    const worst = events.reduce(
      (max, [, duration]) => Math.max(max, duration),
      0,
    );
    console.log(
      `INP-LAB-S12-HOVER (CPU 4×): maior duração ${Math.round(worst)} ms em ${events.length} eventos`,
    );
    expect(worst).toBeLessThanOrEqual(200);
    await client.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    await context.close();
  });
});
