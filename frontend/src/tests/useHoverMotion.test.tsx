import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import gsap from "gsap";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import ButtonFace from "../components/ButtonFace";
import DotFace from "../components/DotFace";
import Footer from "../components/Footer";
import { entryEdge, useHoverMotion } from "../hooks/useHoverMotion";

const BOX = { left: 100, top: 100, width: 200, height: 48 } as DOMRect;

/** A page with one of each hover target, wired to the hover hook. */
function Page() {
  useHoverMotion();
  return (
    <>
      <a href="/x" className="btn-primary">
        <ButtonFace>Quero ser cliente</ButtonFace>
      </a>
      <button type="button" className="btn-outline" disabled>
        <ButtonFace>Desativado</ButtonFace>
      </button>
      <a
        href="/api/whatsapp/?origem=geral"
        className="whatsapp-float"
        aria-label="Conversar pelo WhatsApp"
      >
        <ButtonFace icon={<svg aria-hidden="true" />} />
      </a>
      <button type="button" className="dot-btn" aria-label="Fechar">
        <DotFace spin>✕</DotFace>
      </button>
      <button type="button" className="dot-btn" aria-label="Etapa 1">
        <DotFace>1</DotFace>
      </button>
      <button
        type="button"
        className="dot-btn"
        aria-label="Etapa 2"
        aria-current="step"
      >
        <DotFace>2</DotFace>
      </button>
      <nav>
        <a href="/a" className="site-nav__link">
          Projetos
          <span className="site-nav__underline" aria-hidden="true" />
        </a>
        <a href="/b" className="site-nav__link" aria-current="page">
          Início
          <span className="site-nav__underline" aria-hidden="true" />
        </a>
      </nav>
    </>
  );
}

/** Parts of the button that GSAP moves. */
function parts(button: Element) {
  return {
    fill: button.querySelector<HTMLElement>(".btn-fx__fill")!,
    text: button.querySelector<HTMLElement>(".btn-label__text")!,
    clone: button.querySelector<HTMLElement>(".btn-label__clone")!,
  };
}

/** Sends a pointer event at a point, as the browser does when it crosses. */
function pointer(
  target: Element,
  type: "pointerenter" | "pointerleave",
  x: number,
  y: number,
  pointerType = "mouse",
) {
  const event = new MouseEvent(type, { clientX: x, clientY: y });
  Object.defineProperty(event, "pointerType", { value: pointerType });
  fireEvent(target, event);
}

/** Gives an element a fixed box, since jsdom does no layout. */
function giveBox(element: Element, box = BOX) {
  vi.spyOn(element, "getBoundingClientRect").mockReturnValue({
    ...box,
    right: box.left + box.width,
    bottom: box.top + box.height,
    x: box.left,
    y: box.top,
    toJSON: () => ({}),
  });
}

/**
 * jsdom never matches `:focus-visible` (no keyboard modality), so a test that
 * wants the keyboard ring lets the focused element match it.
 */
function simulateFocusVisible() {
  const matches = Element.prototype.matches;
  vi.spyOn(Element.prototype, "matches").mockImplementation(function (
    this: Element,
    selector: string,
  ) {
    if (selector === ":focus-visible") return this === document.activeElement;
    return matches.call(this, selector);
  });
}

/**
 * Lists the .tsx component files under a directory.
 *
 * @yields The path of each file.
 */
function* sources(dir: string): Generator<string> {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) yield* sources(full);
    else if (/\.tsx$/.test(entry) && !/\.test\./.test(entry)) yield full;
  }
}

/** Waits until GSAP has no tween left on the given elements. */
async function idle(...elements: Element[]) {
  await waitFor(() => expect(gsap.getTweensOf(elements)).toHaveLength(0), {
    timeout: 1_500,
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("entryEdge (RF-14)", () => {
  it.each([
    [102, 124, "left"],
    [298, 124, "right"],
    [200, 101, "top"],
    [200, 147, "bottom"],
    [120, 106, "left"],
  ])("finds the edge nearest to (%i, %i): %s", (x, y, edge) => {
    expect(entryEdge(BOX, x, y)).toBe(edge);
  });

  it("answers left for a box with no size", () => {
    expect(entryEdge({ ...BOX, width: 0 } as DOMRect, 0, 0)).toBe("left");
  });
});

describe("hover motion (RF-14)", () => {
  it("brings the fill from the edge the cursor entered and rolls the label", async () => {
    render(<Page />);
    const button = screen.getByRole("link", { name: "Quero ser cliente" });
    giveBox(button);
    pointer(button, "pointerenter", 102, 124);
    const { fill, text, clone } = parts(button);
    await waitFor(() => expect(gsap.getProperty(fill, "scaleX")).toBe(1), {
      timeout: 1_500,
    });
    await idle(fill, text, clone);
    expect(fill.style.transformOrigin).toBe("0% 50%");
    expect(gsap.getProperty(text, "yPercent")).toBe(-100);
    expect(gsap.getProperty(clone, "yPercent")).toBe(0);
  });

  it.each([
    ["right", 298, 124, "100% 50%", "scaleX"],
    ["top", 200, 101, "50% 0%", "scaleY"],
    ["bottom", 200, 147, "50% 100%", "scaleY"],
  ])("enters from the %s edge", async (_edge, x, y, origin, axis) => {
    render(<Page />);
    const button = screen.getByRole("link", { name: "Quero ser cliente" });
    giveBox(button);
    pointer(button, "pointerenter", x, y);
    const { fill } = parts(button);
    await waitFor(() => expect(gsap.getProperty(fill, axis)).toBe(1), {
      timeout: 1_500,
    });
    expect(fill.style.transformOrigin).toBe(origin);
  });

  it("leaves toward the edge the cursor left through", async () => {
    render(<Page />);
    const button = screen.getByRole("link", { name: "Quero ser cliente" });
    giveBox(button);
    const { fill, text, clone } = parts(button);
    pointer(button, "pointerenter", 102, 124);
    await waitFor(() => expect(gsap.getProperty(fill, "scaleX")).toBe(1), {
      timeout: 1_500,
    });
    pointer(button, "pointerleave", 298, 124);
    await waitFor(() => expect(gsap.getProperty(fill, "scaleX")).toBe(0), {
      timeout: 1_500,
    });
    await idle(fill, text, clone);
    expect(fill.style.transformOrigin).toBe("100% 50%");
    expect(gsap.getProperty(text, "yPercent")).toBe(0);
    expect(gsap.getProperty(clone, "yPercent")).toBe(100);
  });

  it("leaves no tween behind after entering and leaving fast", async () => {
    render(<Page />);
    const button = screen.getByRole("link", { name: "Quero ser cliente" });
    giveBox(button);
    const { fill, text, clone } = parts(button);
    for (let index = 0; index < 5; index += 1) {
      pointer(button, "pointerenter", 102, 124);
      pointer(button, "pointerleave", 298, 124);
    }
    await waitFor(() => expect(gsap.getProperty(fill, "scaleX")).toBe(0), {
      timeout: 1_500,
    });
    await waitFor(
      () => expect(gsap.getTweensOf([fill, text, clone])).toHaveLength(0),
      { timeout: 1_500 },
    );
    expect(gsap.getProperty(text, "yPercent")).toBe(0);
  });

  it("keeps a single accessible name for the rolling label", () => {
    render(<Page />);
    expect(
      screen.getAllByRole("link", { name: "Quero ser cliente" }),
    ).toHaveLength(1);
    const clone = document.querySelector(".btn-label__clone")!;
    expect(clone).toHaveAttribute("aria-hidden", "true");
    expect(clone).toHaveTextContent("Quero ser cliente");
  });

  it("does not animate a disabled button", () => {
    render(<Page />);
    const button = screen.getByRole("button", { name: "Desativado" });
    giveBox(button);
    pointer(button, "pointerenter", 102, 124);
    const { fill, text, clone } = parts(button);
    expect(gsap.getTweensOf([fill, text, clone])).toHaveLength(0);
  });

  it("resets a button disabled under the cursor when the cursor leaves", async () => {
    render(<Page />);
    const button = screen.getByRole("button", { name: "Desativado" });
    button.removeAttribute("disabled");
    giveBox(button);
    pointer(button, "pointerenter", 102, 124);
    const { text } = parts(button);
    await waitFor(() => expect(gsap.getProperty(text, "yPercent")).toBe(-100), {
      timeout: 1_500,
    });
    button.setAttribute("disabled", "");
    pointer(button, "pointerleave", 102, 200);
    await waitFor(() => expect(gsap.getProperty(text, "yPercent")).toBe(0), {
      timeout: 1_500,
    });
  });

  it("ignores touch pointers: no hover sticks after a tap", () => {
    render(<Page />);
    const button = screen.getByRole("link", { name: "Quero ser cliente" });
    giveBox(button);
    pointer(button, "pointerenter", 102, 124, "touch");
    const { fill } = parts(button);
    expect(gsap.getTweensOf(fill)).toHaveLength(0);
    expect(fill.style.transform).toBe("");
  });

  it("applies the same state on keyboard focus, without a direction", async () => {
    simulateFocusVisible();
    render(<Page />);
    const button = screen.getByRole("link", { name: "Quero ser cliente" });
    const { fill, clone } = parts(button);
    button.focus();
    expect(gsap.getTweensOf(fill).length).toBeGreaterThan(0);
    await waitFor(() => expect(gsap.getProperty(fill, "scaleX")).toBe(1), {
      timeout: 1_500,
    });
    await waitFor(() => expect(gsap.getProperty(clone, "yPercent")).toBe(0), {
      timeout: 1_500,
    });
    button.blur();
    await waitFor(() => expect(gsap.getProperty(fill, "scaleX")).toBe(0), {
      timeout: 1_500,
    });
    await idle(fill, clone);
    expect(gsap.getProperty(clone, "yPercent")).toBe(100);
  });

  it("does not animate on a mouse-click focus (no keyboard ring)", () => {
    render(<Page />);
    const button = screen.getByRole("link", { name: "Quero ser cliente" });
    button.focus();
    expect(gsap.getTweensOf(parts(button).fill)).toHaveLength(0);
  });

  it("keeps the state while the keyboard focus stays after the cursor leaves", async () => {
    simulateFocusVisible();
    render(<Page />);
    const button = screen.getByRole("link", { name: "Quero ser cliente" });
    giveBox(button);
    const { fill } = parts(button);
    button.focus();
    await waitFor(() => expect(gsap.getProperty(fill, "scaleX")).toBe(1), {
      timeout: 1_500,
    });
    pointer(button, "pointerenter", 102, 124);
    pointer(button, "pointerleave", 298, 124);
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(gsap.getProperty(fill, "scaleX")).toBe(1);
  });

  it("draws the underline of a nav link from the side of the cursor", async () => {
    render(<Page />);
    const link = screen.getByRole("link", { name: "Projetos" });
    giveBox(link, { left: 100, top: 20, width: 80, height: 44 } as DOMRect);
    pointer(link, "pointerenter", 178, 42);
    const line = link.querySelector<HTMLElement>(".site-nav__underline")!;
    await waitFor(() => expect(gsap.getProperty(line, "scaleX")).toBe(1), {
      timeout: 1_500,
    });
    expect(line.style.transformOrigin).toBe("100% 50%");
    pointer(link, "pointerleave", 102, 42);
    await waitFor(() => expect(gsap.getProperty(line, "scaleX")).toBe(0), {
      timeout: 1_500,
    });
    expect(line.style.transformOrigin).toBe("0% 50%");
  });

  it("draws the accent underline of the footer link and fills the LinkedIn circle", async () => {
    render(
      <MemoryRouter>
        <Page />
        <Footer />
      </MemoryRouter>,
    );
    const link = screen.getByRole("link", { name: "Política de Privacidade" });
    giveBox(link, { left: 100, top: 20, width: 160, height: 44 } as DOMRect);
    pointer(link, "pointerenter", 102, 42);
    const line = link.querySelector<HTMLElement>(".site-footer__underline")!;
    await waitFor(() => expect(gsap.getProperty(line, "scaleX")).toBe(1), {
      timeout: 1_500,
    });
    expect(line.style.transformOrigin).toBe("0% 50%");

    const linkedin = screen.getByRole("link", {
      name: "LinkedIn de Rhenan Ferreira",
    });
    pointer(linkedin, "pointerenter", 0, 0);
    const fill = linkedin.querySelector<HTMLElement>(".dot-fill")!;
    await waitFor(() => expect(gsap.getProperty(fill, "scale")).toBe(1), {
      timeout: 1_500,
    });
    pointer(linkedin, "pointerleave", 0, 0);
    await waitFor(() => expect(gsap.getProperty(fill, "scale")).toBe(0.6), {
      timeout: 1_500,
    });
  });

  it("does not draw the hover underline on the current page link", () => {
    render(<Page />);
    const link = screen.getByRole("link", { name: "Início" });
    giveBox(link, { left: 100, top: 20, width: 80, height: 44 } as DOMRect);
    pointer(link, "pointerenter", 102, 42);
    const line = link.querySelector<HTMLElement>(".site-nav__underline")!;
    expect(gsap.getTweensOf(line)).toHaveLength(0);
  });

  it("marks <html data-fx> while active and clears it on unmount", () => {
    const { unmount } = render(<Page />);
    expect(document.documentElement.dataset.fx).toBe("on");
    unmount();
    expect(document.documentElement.dataset.fx).toBeUndefined();
  });

  it("does nothing with reduced motion: the plain CSS swap applies", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({
        matches: !query.includes("no-preference") && query.includes("hover"),
        media: query,
        addEventListener() {},
        removeEventListener() {},
        addListener() {},
        removeListener() {},
      })),
    );
    render(<Page />);
    expect(document.documentElement.dataset.fx).toBeUndefined();
    const button = screen.getByRole("link", { name: "Quero ser cliente" });
    giveBox(button);
    pointer(button, "pointerenter", 102, 124);
    expect(gsap.getTweensOf(parts(button).fill)).toHaveLength(0);
  });

  it("does nothing on touch-only devices (no precise hover)", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({
        matches: !query.includes("hover: hover"),
        media: query,
        addEventListener() {},
        removeEventListener() {},
        addListener() {},
        removeListener() {},
      })),
    );
    render(<Page />);
    expect(document.documentElement.dataset.fx).toBeUndefined();
  });
});

describe("floating WhatsApp button (RF-01, RF-14)", () => {
  it("plays the same fill and rolling glyph as the other buttons", async () => {
    render(<Page />);
    const button = screen.getByRole("link", {
      name: "Conversar pelo WhatsApp",
    });
    giveBox(button, { left: 100, top: 100, width: 56, height: 56 } as DOMRect);
    pointer(button, "pointerenter", 100, 128);
    const { fill, text, clone } = parts(button);
    await waitFor(() => expect(gsap.getProperty(fill, "scaleX")).toBe(1), {
      timeout: 1_500,
    });
    await idle(fill, text, clone);
    expect(fill.style.transformOrigin).toBe("0% 50%");
    expect(gsap.getProperty(text, "yPercent")).toBe(-100);
    expect(gsap.getProperty(clone, "yPercent")).toBe(0);
    pointer(button, "pointerleave", 156, 128);
    await waitFor(() => expect(gsap.getProperty(fill, "scaleX")).toBe(0), {
      timeout: 1_500,
    });
  });

  it("keeps a single accessible name and hides the rolling copy", () => {
    render(<Page />);
    expect(
      screen.getAllByRole("link", { name: "Conversar pelo WhatsApp" }),
    ).toHaveLength(1);
    const button = screen.getByRole("link", {
      name: "Conversar pelo WhatsApp",
    });
    expect(
      button.querySelector(".btn-label__clone")?.getAttribute("aria-hidden"),
    ).toBe("true");
  });
});

describe("round controls (RF-14)", () => {
  /** Parts of a round control that GSAP moves. */
  function dot(name: string) {
    const button = screen.getByRole("button", { name });
    return {
      button,
      fill: button.querySelector<HTMLElement>(".dot-fill")!,
      on: button.querySelector<HTMLElement>(".dot-glyph__on")!,
      glyph: button.querySelector<HTMLElement>(".dot-glyph")!,
    };
  }

  it("grows the circle from the center, never from nothing", async () => {
    render(<Page />);
    const { button, fill, on } = dot("Etapa 1");
    pointer(button, "pointerenter", 10, 10);
    expect(Number(gsap.getProperty(fill, "scale"))).toBeGreaterThanOrEqual(0.6);
    await waitFor(() => expect(gsap.getTweensOf(fill)).toHaveLength(0), {
      timeout: 1_500,
    });
    expect(gsap.getProperty(fill, "scale")).toBe(1);
    expect(gsap.getProperty(fill, "autoAlpha")).toBe(1);
    expect(gsap.getProperty(on, "autoAlpha")).toBe(1);
    pointer(button, "pointerleave", 50, 50);
    await waitFor(() => expect(gsap.getTweensOf(fill)).toHaveLength(0), {
      timeout: 1_500,
    });
    expect(gsap.getProperty(fill, "autoAlpha")).toBe(0);
    expect(gsap.getProperty(fill, "scale")).toBe(0.6);
  });

  it("turns the cross a quarter on hover, and back on leave", async () => {
    render(<Page />);
    const { button, glyph } = dot("Fechar");
    pointer(button, "pointerenter", 10, 10);
    await waitFor(() => expect(gsap.getProperty(glyph, "rotation")).toBe(90), {
      timeout: 1_500,
    });
    pointer(button, "pointerleave", 50, 50);
    await waitFor(() => expect(gsap.getProperty(glyph, "rotation")).toBe(0), {
      timeout: 1_500,
    });
  });

  it("shows the same state from the keyboard, without the turn", async () => {
    simulateFocusVisible();
    render(<Page />);
    const { button, fill, glyph } = dot("Fechar");
    button.focus();
    await waitFor(() => expect(gsap.getProperty(fill, "autoAlpha")).toBe(1), {
      timeout: 1_500,
    });
    expect(gsap.getProperty(glyph, "rotation")).toBe(0);
  });

  it("gives the current step no hover", () => {
    render(<Page />);
    const { button, fill } = dot("Etapa 2");
    pointer(button, "pointerenter", 10, 10);
    expect(gsap.getTweensOf(fill)).toHaveLength(0);
  });

  it("clears the hover of a step clicked into the current one, once the cursor leaves", async () => {
    render(<Page />);
    const { button, fill, on } = dot("Etapa 1");
    pointer(button, "pointerenter", 10, 10);
    await idle(fill, on);
    expect(gsap.getProperty(fill, "autoAlpha")).toBe(1);
    button.setAttribute("aria-current", "step");
    pointer(button, "pointerleave", 50, 50);
    await idle(fill, on);
    button.removeAttribute("aria-current");
    expect(gsap.getProperty(fill, "autoAlpha")).toBe(0);
    expect(gsap.getProperty(on, "autoAlpha")).toBe(0);
  });

  it("leaves no tween behind after entering and leaving fast", async () => {
    render(<Page />);
    const { button, fill, on, glyph } = dot("Fechar");
    for (let index = 0; index < 5; index += 1) {
      pointer(button, "pointerenter", 10, 10);
      pointer(button, "pointerleave", 50, 50);
    }
    await waitFor(
      () => expect(gsap.getTweensOf([fill, on, glyph])).toHaveLength(0),
      { timeout: 1_500 },
    );
    expect(gsap.getProperty(fill, "autoAlpha")).toBe(0);
  });
});

/** Reads the declarations of one rule of buttons.css, by its exact selector. */
function ruleOf(selector: string): string {
  const css = readFileSync(
    path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      "../styles/components/buttons.css",
    ),
    "utf8",
  );
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`(?:^|\\n)\\s*${escaped}\\s*\\{([^}]*)\\}`).exec(
    css,
  );
  if (!match) throw new Error(`rule ${selector} not found in buttons.css`);
  return match[1];
}

describe("rolling label clipping window (RF-14)", () => {
  it("clips to the text box: the label has no padding of its own", () => {
    expect(ruleOf(".btn-label")).toContain("overflow: hidden");
    expect(ruleOf(".btn-label")).not.toMatch(/padding/);
  });

  it("keeps the room for descenders inside the text box that rolls out", () => {
    expect(ruleOf(".btn-label__text")).toMatch(/padding-block:\s*0\.15em/);
    expect(ruleOf(".btn-label")).toMatch(/margin-block:\s*-0\.15em/);
  });

  it("makes the copy fill the same window, with no padding of its own", () => {
    const clone = ruleOf(".btn-label__clone");
    expect(clone).toMatch(/inset:\s*0/);
    expect(clone).not.toMatch(/padding/);
  });

  it("rolls the text out by its whole box and the copy in from one box below", async () => {
    render(<Page />);
    const button = screen.getByRole("link", { name: "Quero ser cliente" });
    giveBox(button);
    const { fill, text, clone } = parts(button);
    expect(gsap.getProperty(text, "yPercent")).toBe(0);
    pointer(button, "pointerenter", 102, 124);
    await waitFor(() => expect(gsap.getProperty(fill, "scaleX")).toBe(1), {
      timeout: 1_500,
    });
    await idle(fill, text, clone);
    expect(gsap.getProperty(text, "yPercent")).toBe(-100);
    expect(gsap.getProperty(text, "y")).toBe(0);
    expect(gsap.getProperty(clone, "yPercent")).toBe(0);
    expect(gsap.getProperty(clone, "y")).toBe(0);
  });
});

describe("fill covers the border at the end of the hover (RF-14)", () => {
  it("marks the button as filled when the fill is complete and unmarks it on leave", async () => {
    render(<Page />);
    const button = screen.getByRole("link", { name: "Quero ser cliente" });
    giveBox(button);
    const { fill, text, clone } = parts(button);
    expect(button).not.toHaveAttribute("data-filled");
    pointer(button, "pointerenter", 102, 124);
    expect(button).not.toHaveAttribute("data-filled");
    await idle(fill, text, clone);
    expect(button).toHaveAttribute("data-filled");
    pointer(button, "pointerleave", 298, 124);
    expect(button).not.toHaveAttribute("data-filled");
    await idle(fill, text, clone);
    expect(button).not.toHaveAttribute("data-filled");
  });

  it("does not mark a hover that was left before the fill finished", async () => {
    render(<Page />);
    const button = screen.getByRole("link", { name: "Quero ser cliente" });
    giveBox(button);
    const { fill, text, clone } = parts(button);
    pointer(button, "pointerenter", 102, 124);
    pointer(button, "pointerleave", 102, 124);
    await idle(fill, text, clone);
    expect(button).not.toHaveAttribute("data-filled");
  });

  it("paints the background and the ring in the fill color once filled, unless disabled", () => {
    const css = readFileSync(
      path.resolve(
        path.dirname(fileURLToPath(import.meta.url)),
        "../styles/components/buttons.css",
      ),
      "utf8",
    );
    const bodies = [...css.matchAll(/\[data-filled\]\s*\{([^}]*)\}/g)].map(
      (match) => match[1],
    );
    expect(bodies).toHaveLength(3);
    expect(bodies[0]).toMatch(/background:\s*var\(--btn-bg\)/);
    expect(bodies[1]).toMatch(/background:\s*var\(--btn-fill\)/);
    expect(bodies[2]).toMatch(
      /box-shadow:\s*inset 0 0 0 2px var\(--btn-fill\)/,
    );
  });
});

describe("button markup (RF-14)", () => {
  it("wraps the label in ButtonFace wherever a .btn-* class is used", () => {
    const root = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      "..",
    );
    const offenders: string[] = [];
    for (const file of sources(root)) {
      const content = readFileSync(file, "utf8");
      if (
        /className="[^"]*\b(btn-(primary|outline|dark|whatsapp)|whatsapp-float)\b/.test(
          content,
        ) &&
        !content.includes("ButtonFace")
      ) {
        offenders.push(path.relative(root, file));
      }
    }
    expect(offenders).toEqual([]);
  });

  it("wraps the glyph in DotFace wherever a .dot-btn class is used", () => {
    const root = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      "..",
    );
    const offenders: string[] = [];
    for (const file of sources(root)) {
      const content = readFileSync(file, "utf8");
      if (
        /className="[^"]*\bdot-btn\b/.test(content) &&
        !content.includes("DotFace")
      ) {
        offenders.push(path.relative(root, file));
      }
    }
    expect(offenders).toEqual([]);
  });
});
