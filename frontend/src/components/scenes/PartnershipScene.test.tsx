import { useState } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import gsap from "gsap";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PartnershipScene from "./PartnershipScene";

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

/**
 * The scene with a slot for its panel, as the header of /seja-cliente gives it
 * (the panel is portaled into the text column).
 */
function Scene() {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  return (
    <>
      <div ref={setSlot} />
      <PartnershipScene panelSlot={slot} />
    </>
  );
}

/** The step the stepper marks as current (1 to 4), or 0. */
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

describe("PartnershipScene (RF-15)", () => {
  beforeEach(() => {
    observed = 0;
    vi.stubGlobal("IntersectionObserver", FakeObserver);
    document.documentElement.style.setProperty("--duration-scene-step", "40ms");
  });

  afterEach(() => {
    document.documentElement.style.removeProperty("--duration-scene-step");
    vi.unstubAllGlobals();
  });

  it("shows the three labelled stations, the legend and four numbered steps", () => {
    render(<Scene />);
    const tags = Array.from(document.querySelectorAll(".ps-tag")).map((tag) =>
      tag.textContent?.trim(),
    );
    expect(tags).toEqual(
      expect.arrayContaining(["Sua empresa", "Demanda técnica", "Engendrar"]),
    );
    const steps = screen
      .getByRole("list", { name: "Etapas da parceria" })
      .querySelectorAll("button");
    expect(steps).toHaveLength(4);
    expect(steps[2]).toHaveAccessibleName(
      "Etapa 3: A Engendrar desenvolve a solução",
    );
    const legend = screen.getByRole("list", { name: "Legenda das linhas" });
    expect(legend).toHaveTextContent(/contato.*demanda.*solução/s);
    const markers = Array.from(document.querySelectorAll(".ps-marker")).map(
      (marker) => marker.textContent,
    );
    expect(markers).toEqual(["1", "2", "3", "4"]);
    expect(document.querySelector(".ps-svg")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    expect(
      screen.getByRole("region", { name: "Como funciona a parceria" }),
    ).toBeInTheDocument();
  });

  it("has no Voltar and Avançar: the numbered steps reach every step", () => {
    render(<Scene />);
    expect(screen.queryByRole("button", { name: "Voltar" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Avançar" })).toBeNull();
    expect(
      screen.getByRole("button", { name: "Continuar" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Repetir" })).toBeInTheDocument();
  });

  it("puts the controls and the legend above the card", () => {
    render(<Scene />);
    const scene = screen.getByRole("region", {
      name: "Como funciona a parceria",
    });
    const order = Array.from(scene.children).map((child) => child.className);
    expect(order.indexOf("ps-bar")).toBeLessThan(order.indexOf("ps-legend"));
    expect(order.indexOf("ps-legend")).toBeLessThan(order.indexOf("ps-stage"));
  });

  it("starts at the introduction and waits until half of it is on screen", () => {
    render(<Scene />);
    expect(observed).toBe(1);
    expect(currentStep()).toBe(0);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
      "Como funciona a parceria",
    );
    expect(document.querySelector(".ps-svg")).toHaveAttribute(
      "data-status",
      "none",
    );
    act(() => trigger([{ intersectionRatio: 0.2 }]));
    expect(currentStep()).toBe(0);
  });

  it("plays the four steps once and ends solved, with nothing left running", async () => {
    render(<Scene />);
    show();
    await waitFor(() => expect(currentStep()).toBe(4), { timeout: 4_000 });
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
      "Você recebe a solução documentada",
    );
    await settled();
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(currentStep()).toBe(4);
    expect(
      screen.getByRole("button", {
        name: "Etapa 4: Você recebe a solução documentada",
      }),
    ).toHaveAttribute("aria-current", "step");
    expect(document.querySelector(".ps-svg")).toHaveAttribute(
      "data-status",
      "solved",
    );
    expect(
      document.querySelector<SVGElement>(".ps-badge--solved")?.style.visibility,
    ).not.toBe("hidden");
    expect(
      document.querySelector<SVGElement>(".ps-badge--problem")?.style
        .visibility,
    ).toBe("hidden");
  });

  it("shows the cross while the problem lasts and the check once solved", async () => {
    const user = userEvent.setup();
    render(<Scene />);
    for (const step of [1, 2, 3]) {
      await user.click(
        screen.getByRole("button", { name: new RegExp(`Etapa ${step}:`) }),
      );
      await settled();
      expect(document.querySelector(".ps-svg")).toHaveAttribute(
        "data-status",
        "problem",
      );
      expect(
        document.querySelector<SVGElement>(".ps-badge--problem")?.style
          .visibility,
      ).not.toBe("hidden");
      expect(
        document.querySelector<SVGElement>(".ps-badge--solved")?.style
          .visibility,
      ).toBe("hidden");
    }
    await user.click(screen.getByRole("button", { name: /Etapa 4:/ }));
    expect(document.querySelector(".ps-svg")).toHaveAttribute(
      "data-status",
      "solved",
    );
  }, 12_000);

  it("follows the cycle: contact with Engendrar first, then the demand", async () => {
    const user = userEvent.setup();
    render(<Scene />);
    const engendrar = document.querySelector<SVGElement>('g[data-from="1"]');
    const demand = document.querySelector<SVGElement>('g[data-from="2"]');
    const bubble = () =>
      document.querySelector<SVGElement>(".ps-bubble")?.style.visibility;
    await user.click(screen.getByRole("button", { name: /Etapa 1:/ }));
    await settled();
    expect(engendrar?.style.visibility).not.toBe("hidden");
    expect(demand?.style.visibility).toBe("hidden");
    expect(bubble()).not.toBe("hidden");
    await user.click(screen.getByRole("button", { name: /Etapa 2:/ }));
    await settled();
    expect(demand?.style.visibility).not.toBe("hidden");
    expect(bubble()).toBe("hidden");
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
      "Você repassa a demanda técnica",
    );
  });

  it("does not announce the autoplay, only the steps the visitor chooses", async () => {
    const user = userEvent.setup();
    render(<Scene />);
    const status = screen.getByRole("status");
    show();
    await waitFor(() => expect(currentStep()).toBe(4), { timeout: 4_000 });
    expect(status).toHaveTextContent("");
    await user.click(screen.getByRole("button", { name: /Etapa 2:/ }));
    expect(status).toHaveTextContent(
      "Etapa 2 de 4: Você repassa a demanda técnica",
    );
  });

  it("jumps from the numbered step and shows the title of the step", async () => {
    const user = userEvent.setup();
    render(<Scene />);
    await user.click(screen.getByRole("button", { name: /Etapa 2:/ }));
    expect(currentStep()).toBe(2);
    await user.click(screen.getByRole("button", { name: /Etapa 3:/ }));
    expect(currentStep()).toBe(3);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
      "A Engendrar desenvolve a solução",
    );
    expect(screen.getByText("Etapa 3 de 4")).toBeInTheDocument();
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

  it("cancels the autoplay when a control is used", async () => {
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
      name: "Como funciona a parceria",
    });
    await user.hover(scene);
    show();
    await new Promise((resolve) => setTimeout(resolve, 300));
    const held = currentStep();
    expect(held).toBe(1);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(currentStep()).toBe(held);
    await user.unhover(scene);
    await waitFor(() => expect(currentStep()).toBe(4), { timeout: 4_000 });
  });

  it("pauses and continues the autoplay from the buttons", async () => {
    const user = userEvent.setup();
    render(<Scene />);
    show();
    await waitFor(() => expect(currentStep()).toBeGreaterThanOrEqual(1));
    await user.click(screen.getByRole("button", { name: "Pausar" }));
    const paused = currentStep();
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(currentStep()).toBe(paused);
    await user.click(screen.getByRole("button", { name: "Continuar" }));
    await waitFor(() => expect(currentStep()).toBe(4), { timeout: 4_000 });
  });

  it("goes on when Continuar is clicked with the cursor resting on the scene", async () => {
    const user = userEvent.setup();
    render(<Scene />);
    show();
    await waitFor(() => expect(currentStep()).toBeGreaterThanOrEqual(1));
    await user.click(screen.getByRole("button", { name: "Pausar" }));
    await user.hover(screen.getByRole("button", { name: "Continuar" }));
    await user.click(screen.getByRole("button", { name: "Continuar" }));
    await waitFor(() => expect(currentStep()).toBe(4), { timeout: 4_000 });
  });

  it("repeats from the first step", async () => {
    const user = userEvent.setup();
    render(<Scene />);
    await user.click(screen.getByRole("button", { name: /Etapa 3:/ }));
    await user.click(screen.getByRole("button", { name: "Repetir" }));
    await waitFor(() => expect(currentStep()).toBe(4), { timeout: 4_000 });
  });

  it("turns the gear only while the team works on the demand (step 3)", async () => {
    const user = userEvent.setup();
    render(<Scene />);
    const points = () =>
      document.querySelector(".ps-gear.iso-al")?.getAttribute("points");
    const resting = points();
    await user.click(screen.getByRole("button", { name: /Etapa 2:/ }));
    expect(points()).toBe(resting);
    await user.click(screen.getByRole("button", { name: /Etapa 3:/ }));
    await settled();
    const worked = points();
    expect(worked).not.toBe(resting);
    await user.click(screen.getByRole("button", { name: /Etapa 4:/ }));
    await settled();
    expect(points()).toBe(worked);
  });

  it("opens complete and solved with reduced motion, with no animation at all", async () => {
    reduceMotion();
    const user = userEvent.setup();
    render(<Scene />);
    expect(observed).toBe(0);
    expect(currentStep()).toBe(4);
    expect(document.querySelector(".ps-svg")).toHaveAttribute(
      "data-status",
      "solved",
    );
    expect(
      document.querySelector<SVGElement>(".ps-badge--solved")?.style.visibility,
    ).not.toBe("hidden");
    expect(gsap.globalTimeline.getChildren(false, true, true)).toHaveLength(0);

    await user.click(screen.getByRole("button", { name: /Etapa 2:/ }));
    expect(currentStep()).toBe(2);
    expect(
      document.querySelector<SVGElement>(".ps-badge--solved")?.style.visibility,
    ).toBe("hidden");
    expect(gsap.globalTimeline.getChildren(false, true, true)).toHaveLength(0);
  });
});
