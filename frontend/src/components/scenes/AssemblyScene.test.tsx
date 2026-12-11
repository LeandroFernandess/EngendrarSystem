import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AssemblyScene from "./AssemblyScene";

type Observed = (entries: Partial<IntersectionObserverEntry>[]) => void;

/** Last observer callback, delivered only while that observer is connected. */
let trigger: Observed = () => undefined;
let observed = 0;
let disconnected = 0;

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
    disconnected += 1;
  }

  /** Part of the observer contract; unused here. */
  unobserve() {}

  /** Part of the observer contract; unused here. */
  takeRecords() {
    return [];
  }
}

/** Stubs IntersectionObserver so the test decides when the scene is visible. */
function stubObserver() {
  observed = 0;
  disconnected = 0;
  vi.stubGlobal("IntersectionObserver", FakeObserver);
}

/** Reads the data-step attribute of the stage. */
function stageStep(): string | null {
  return document.querySelector(".asm-stage")!.getAttribute("data-step");
}

describe("AssemblyScene (RF-03)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    stubObserver();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("renders one labelled illustration with five step controls", () => {
    render(<AssemblyScene />);
    expect(
      screen.getByRole("img", {
        name: /Montagem ilustrativa de um conjunto mecânico/,
      }),
    ).toBeInTheDocument();
    const steps = within(
      screen.getByRole("list", { name: "Etapas da montagem" }),
    ).getAllByRole("button");
    expect(steps).toHaveLength(5);
    expect(steps[0]).toHaveAccessibleName(/Etapa 1: Base/);
    expect(
      screen.getByRole("button", { name: "Vista explodida" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Montar de novo" }),
    ).toBeInTheDocument();
  });

  it("puts the control bar above the card, as round steps and two outline actions", () => {
    const { container } = render(<AssemblyScene />);
    const figure = container.querySelector(".asm")!;
    const order = Array.from(figure.children).map((child) => child.className);
    expect(order.indexOf("asm-bar")).toBeLessThan(order.indexOf("asm-stage"));
    const steps = screen
      .getByRole("list", { name: "Etapas da montagem" })
      .querySelectorAll("button");
    for (const step of steps) {
      expect(step).toHaveClass("dot-btn");
      expect(step.querySelector(".dot-fill")).not.toBeNull();
    }
    for (const name of ["Vista explodida", "Montar de novo"]) {
      const action = screen.getByRole("button", { name });
      expect(action).toHaveClass("btn-outline");
      expect(action.querySelector(".btn-fx__fill")).not.toBeNull();
    }
  });

  it("keeps the current step name in the pill inside the card", () => {
    const { container } = render(<AssemblyScene />);
    const stage = container.querySelector(".asm-stage")!;
    expect(stage.querySelector(".asm-pill")).toHaveTextContent(
      "Base. Chapa de base",
    );
  });

  it("does not start building at load, only when half of it is on screen", () => {
    render(<AssemblyScene />);
    expect(observed).toBe(1);
    act(() => vi.advanceTimersByTime(10_000));
    expect(stageStep()).toBe("0");

    act(() => trigger([{ isIntersecting: false, intersectionRatio: 0.2 }]));
    act(() => vi.advanceTimersByTime(10_000));
    expect(stageStep()).toBe("0");

    act(() => trigger([{ isIntersecting: true, intersectionRatio: 0.6 }]));
    expect(disconnected).toBeGreaterThanOrEqual(1);
    act(() => vi.advanceTimersByTime(450 + 4 * 720 + 50));
    expect(stageStep()).toBe("5");
  });

  it("counts a scene taller than the screen as visible when half the screen shows it", () => {
    render(<AssemblyScene />);
    act(() =>
      trigger([
        {
          intersectionRatio: 0.3,
          intersectionRect: { height: 450 } as DOMRectReadOnly,
          rootBounds: { height: 800 } as DOMRectReadOnly,
        },
      ]),
    );
    act(() => vi.advanceTimersByTime(450 + 4 * 720 + 50));
    expect(stageStep()).toBe("5");
  });

  it("builds only once: a later view of the scene does not restart it", () => {
    render(<AssemblyScene />);
    act(() => trigger([{ intersectionRatio: 0.9 }]));
    act(() => vi.advanceTimersByTime(450 + 4 * 720 + 50));
    expect(stageStep()).toBe("5");
    act(() => trigger([{ intersectionRatio: 0.9 }]));
    act(() => vi.advanceTimersByTime(450));
    expect(stageStep()).toBe("5");
  });

  it("cancels the autoplay when the visitor uses a control", async () => {
    vi.useRealTimers();
    const user = userEvent.setup();
    render(<AssemblyScene />);
    act(() => trigger([{ intersectionRatio: 0.9 }]));
    await user.click(screen.getByRole("button", { name: /Etapa 2: Mancal/ }));
    expect(stageStep()).toBe("2");
    await new Promise((resolve) => setTimeout(resolve, 1_800));
    expect(stageStep()).toBe("2");
    expect(
      screen.getByRole("button", { name: /Etapa 2: Mancal/ }),
    ).toHaveAttribute("aria-current", "step");
  });

  it("does not build later when a control was used before the scene was seen", async () => {
    vi.useRealTimers();
    const user = userEvent.setup();
    render(<AssemblyScene />);
    await user.click(
      screen.getByRole("button", { name: /Etapa 3: Engrenagem/ }),
    );
    act(() => trigger([{ intersectionRatio: 0.9 }]));
    await new Promise((resolve) => setTimeout(resolve, 1_200));
    expect(stageStep()).toBe("3");
  });

  it("toggles the exploded view and shows the assembly complete", async () => {
    vi.useRealTimers();
    const user = userEvent.setup();
    render(<AssemblyScene />);
    const stage = document.querySelector(".asm-stage")!;
    await user.click(screen.getByRole("button", { name: "Vista explodida" }));
    expect(stage).toHaveAttribute("data-exploded", "true");
    expect(stage).toHaveAttribute("data-step", "5");
    expect(
      screen.getByRole("button", { name: "Montar conjunto" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("draws no centerline, assembled or exploded; the dimensions and balloons stay", async () => {
    vi.useRealTimers();
    const user = userEvent.setup();
    render(<AssemblyScene />);
    const stage = document.querySelector(".asm-stage")!;
    await user.click(screen.getByRole("button", { name: /^Etapa 5: Cotas/ }));
    expect(stage).toHaveAttribute("data-step", "5");
    expect(stage.querySelector(".asm-centerline")).toBeNull();
    expect(stage.querySelectorAll(".asm-dim")).toHaveLength(3);
    expect(stage.querySelectorAll(".asm-label")).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: "Vista explodida" }));
    expect(stage).toHaveAttribute("data-exploded", "true");
    expect(stage.querySelector(".asm-centerline")).toBeNull();
    expect(stage.querySelectorAll(".asm-balloons")).toHaveLength(1);
    expect(stage.querySelectorAll(".asm-dim")).toHaveLength(3);
  });

  it("opens complete and without autoplay with reduced motion", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({
        matches: query.includes("reduce)"),
        media: query,
        addEventListener() {},
        removeEventListener() {},
      })),
    );
    render(<AssemblyScene />);
    expect(stageStep()).toBe("5");
    expect(observed).toBe(0);
    act(() => vi.advanceTimersByTime(10_000));
    expect(stageStep()).toBe("5");
  });
});
