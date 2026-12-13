import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import gsap from "gsap";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AssemblyScene from "./AssemblyScene";

type Observed = (entries: Partial<IntersectionObserverEntry>[]) => void;

/** Last observer callback; replaced by each FakeObserver. */
let trigger: Observed = () => undefined;
let observed = 0;

/** A minimal IntersectionObserver the test drives by hand. */
class FakeObserver {
  active = true;

  /** Registers the callback as the one `trigger` delivers to. */
  constructor(callback: Observed) {
    trigger = (entries) => {
      if (this.active) callback(entries);
    };
  }

  /** Counts the observed elements. */
  observe() {
    observed += 1;
  }

  /** Stops delivering, as a real observer does. */
  disconnect() {
    this.active = false;
  }

  /** Part of the observer contract; unused here. */
  unobserve() {}

  /** Part of the observer contract; unused here. */
  takeRecords() {
    return [];
  }
}

/** Makes the scene visible to the autoplay. */
function show() {
  act(() => trigger([{ intersectionRatio: 0.8 }]));
}

/** The scene as the header of /projetos renders it. */
function Scene() {
  return <AssemblyScene />;
}

/** The step the stepper marks as current (1 to 6), or 0. */
function currentStep(): number {
  const current = document.querySelector('.ps-step[aria-current="step"]');
  return current
    ? Number(current.getAttribute("aria-label")?.match(/Etapa (\d)/)?.[1])
    : 0;
}

/** Waits until no GSAP animation or timer is left running. */
async function settled() {
  await waitFor(
    () =>
      expect(gsap.globalTimeline.getChildren(false, true, true)).toHaveLength(
        0,
      ),
    { timeout: 6_000 },
  );
}

/** Opacity of the first layer of a part, as painted by the player. */
function shown(part: string): boolean {
  const layer = document.querySelector<SVGGElement>(`[data-part="${part}"]`);
  return layer?.style.visibility !== "hidden";
}

/** Projected offset of the first layer of a part. */
function offsetOf(part: string): string | null {
  return (
    document
      .querySelector(`[data-part="${part}"]`)
      ?.getAttribute("transform") ?? null
  );
}

/** Stubs reduced motion. */
function reduceMotion() {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: query.includes("reduce)") && !query.includes("no-preference"),
      media: query,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
    })),
  );
}

const FAST = {
  "--duration-assembly-step": "40ms",
  "--duration-assembly-hold": "20ms",
  "--duration-scene-part-in": "20ms",
  "--duration-scene-line": "20ms",
  "--duration-scene-badge": "20ms",
};

describe("AssemblyScene", () => {
  beforeEach(() => {
    observed = 0;
    vi.stubGlobal("IntersectionObserver", FakeObserver);
    for (const [name, value] of Object.entries(FAST)) {
      document.documentElement.style.setProperty(name, value);
    }
  });

  afterEach(() => {
    for (const name of Object.keys(FAST)) {
      document.documentElement.style.removeProperty(name);
    }
    vi.unstubAllGlobals();
  });

  it("names the six steps, from the plate to the drawing sheet", () => {
    render(<Scene />);
    const steps = screen
      .getByRole("list", { name: "Etapas da montagem" })
      .querySelectorAll("button");
    expect(
      Array.from(steps, (step) => step.getAttribute("aria-label")),
    ).toEqual([
      "Etapa 1: Chapa de apoio",
      "Etapa 2: Suporte para fixação",
      "Etapa 3: Nervura",
      "Etapa 4: Fixação",
      "Etapa 5: Vista explodida",
      "Etapa 6: Documentação técnica",
    ]);
    expect(
      screen.getByRole("region", { name: "Montagem de um projeto" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("img")).toHaveAccessibleName(
      /Suporte de fixação em perspectiva isométrica/,
    );
  });

  it("starts at the introduction, with nothing drawn, until half of it is on screen", () => {
    render(<Scene />);
    expect(observed).toBe(1);
    expect(currentStep()).toBe(0);
    for (const part of [
      "plate",
      "bracket",
      "rib",
      "bolts",
      "washers",
      "nuts",
    ]) {
      expect(shown(part)).toBe(false);
    }
  });

  it("describes the drawing with the text of the current step, without announcing it", async () => {
    const user = userEvent.setup();
    render(<Scene />);
    const drawing = screen.getByRole("img");
    expect(drawing).toHaveAccessibleDescription(
      /Acompanhe um suporte de fixação ganhar forma/,
    );
    await user.click(screen.getByRole("button", { name: /Etapa 3:/ }));
    expect(drawing).toHaveAccessibleDescription(
      "Nervura. Reforço triangular entre as abas do suporte: aumenta a rigidez e reduz a deformação sob carga.",
    );
  });

  it("has no step panel: the header shows a fixed text instead", () => {
    render(<Scene />);
    expect(document.querySelector(".ps-panel")).toBeNull();
  });

  it("builds, explodes and ends on the drawing sheet, with nothing left running", async () => {
    render(<Scene />);
    show();
    await waitFor(() => expect(currentStep()).toBe(6), { timeout: 6_000 });
    await settled();
    expect(
      document.querySelector<HTMLElement>(".asm-sheet")?.style.visibility,
    ).toBe("visible");
    expect(
      document.querySelector<SVGElement>(".asm-balloons")?.style.visibility,
    ).toBe("hidden");
    expect(
      document.querySelector<HTMLElement>(".asm-legend")?.style.visibility,
    ).toBe("hidden");
    expect(screen.getByRole("button", { name: "Continuar" })).toBeDisabled();
  });

  it("mounts the parts in order and pulls them apart in the exploded view", async () => {
    const user = userEvent.setup();
    render(<Scene />);
    await user.click(screen.getByRole("button", { name: /Etapa 2:/ }));
    await settled();
    expect(shown("plate")).toBe(true);
    expect(shown("bracket")).toBe(true);
    expect(shown("rib")).toBe(false);
    expect(offsetOf("bracket")).toBe("translate(0.00 0.00)");

    await user.click(screen.getByRole("button", { name: /Etapa 4:/ }));
    await settled();
    expect(shown("bolts")).toBe(true);
    expect(shown("nuts")).toBe(true);
    const shank = document.querySelector("[data-shank]");
    expect(shank?.getAttribute("d")).toBe("");

    await user.click(screen.getByRole("button", { name: /Etapa 5:/ }));
    await settled();
    expect(offsetOf("bracket")).not.toBe("translate(0.00 0.00)");
    expect(offsetOf("plate")).toBe("translate(0.00 0.00)");
    expect(shank?.getAttribute("d")).toMatch(/^M/);
    expect(
      document.querySelector<SVGElement>(".asm-balloons")?.style.visibility,
    ).toBe("visible");
    expect(document.querySelectorAll(".asm-balloon")).toHaveLength(6);
    const legend = screen.getByRole("table", {
      name: "Lista de materiais da vista explodida",
    });
    expect(legend.style.visibility).toBe("visible");
    expect(legend.querySelectorAll("tbody tr")).toHaveLength(6);
    expect(legend).toHaveTextContent("Suporte para fixação");
    expect(
      document
        .querySelector<SVGGElement>(".asm-world")
        ?.style.getPropertyValue("--asm-shrink"),
    ).toBe("1.0000");
  }, 12_000);

  it("draws the sheet with the six items of the parts list", () => {
    render(<Scene />);
    const sheet = document.querySelector(".asm-sheet")!;
    for (const text of [
      "CHAPA DE APOIO",
      "SUPORTE PARA FIXAÇÃO",
      "NERVURA",
      "DIN 933 - M20 - 2,5 - 55",
      "DIN 934 - M20 - 2,5",
      "DIN 125 - A21",
      "ENGENDRAR",
    ]) {
      expect(sheet).toHaveTextContent(text);
    }
    expect(sheet.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("does not announce the autoplay, only the steps the visitor chooses", async () => {
    const user = userEvent.setup();
    render(<Scene />);
    const status = screen.getByRole("status");
    show();
    await waitFor(() => expect(currentStep()).toBe(6), { timeout: 6_000 });
    expect(status).toHaveTextContent("");
    await user.click(screen.getByRole("button", { name: /Etapa 3:/ }));
    expect(status).toHaveTextContent("Etapa 3 de 6: Nervura");
  });

  it("steps with the arrow keys while the focus is inside", async () => {
    const user = userEvent.setup();
    render(<Scene />);
    await user.click(screen.getByRole("button", { name: /Etapa 2:/ }));
    await user.keyboard("{ArrowRight}");
    expect(currentStep()).toBe(3);
    await user.keyboard("{ArrowLeft}");
    expect(currentStep()).toBe(2);
  });

  it("cancels the autoplay when a step is chosen", async () => {
    const user = userEvent.setup();
    render(<Scene />);
    show();
    await user.click(screen.getByRole("button", { name: /Etapa 2:/ }));
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(currentStep()).toBe(2);
  });

  it("waits while the cursor is inside and goes on when it leaves", async () => {
    const user = userEvent.setup();
    render(<Scene />);
    const scene = screen.getByRole("region", {
      name: "Montagem de um projeto",
    });
    await user.hover(scene);
    show();
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(currentStep()).toBe(1);
    await user.unhover(scene);
    await waitFor(() => expect(currentStep()).toBe(6), { timeout: 6_000 });
  });

  it("pauses, continues and repeats from the buttons", async () => {
    const user = userEvent.setup();
    render(<Scene />);
    show();
    await waitFor(() => expect(currentStep()).toBeGreaterThanOrEqual(1));
    await user.click(screen.getByRole("button", { name: "Pausar" }));
    const paused = currentStep();
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(currentStep()).toBe(paused);
    await user.click(screen.getByRole("button", { name: "Continuar" }));
    await waitFor(() => expect(currentStep()).toBe(6), { timeout: 6_000 });
    await user.click(screen.getByRole("button", { name: "Repetir" }));
    expect(currentStep()).toBe(1);
    await waitFor(() => expect(currentStep()).toBe(6), { timeout: 6_000 });
  }, 15_000);

  it("opens on the drawing sheet with reduced motion, with no animation at all", async () => {
    reduceMotion();
    const user = userEvent.setup();
    render(<Scene />);
    expect(observed).toBe(0);
    expect(currentStep()).toBe(6);
    expect(
      document.querySelector<HTMLElement>(".asm-sheet")?.style.visibility,
    ).toBe("visible");
    expect(gsap.globalTimeline.getChildren(false, true, true)).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: /Etapa 1:/ }));
    expect(shown("plate")).toBe(true);
    expect(shown("bracket")).toBe(false);
    expect(gsap.globalTimeline.getChildren(false, true, true)).toHaveLength(0);
  });
});
