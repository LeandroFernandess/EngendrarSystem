import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import gsap from "gsap";
import { Link, MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import Layout from "../app/Layout";

/** Renders the layout with a few routes, starting at `initialEntry`. */
function renderAt(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<p>home</p>} />
          <Route path="/seja-cliente" element={<p>seja-cliente</p>} />
          <Route path="/central-tecnica" element={<p>central</p>} />
          <Route
            path="/projetos"
            element={
              <>
                <p>projetos</p>
                <Link to="/projetos/alfa">abrir modal</Link>
              </>
            }
          />
          <Route path="/projetos/:slug" element={<p>modal aberto</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

/** Reads the phase the bands report: idle, covering or revealing. */
function phase(): string | null {
  return document.querySelector(".route-bands")!.getAttribute("data-phase");
}

/** The two bands of the transition. */
function bands(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>(".route-band"));
}

/**
 * A matchMedia whose reduced-motion answer can change while the page is open,
 * and tells the listeners, as a browser does when the setting changes.
 */
function controllableMedia(reduce: boolean) {
  const state = { reduce };
  const listeners = new Set<() => void>();
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      get matches() {
        if (query.includes("no-preference")) return !state.reduce;
        if (query.includes("reduce")) return state.reduce;
        return true;
      },
      media: query,
      addListener: (listener: () => void) => listeners.add(listener),
      removeListener: (listener: () => void) => listeners.delete(listener),
      addEventListener: (_type: string, listener: () => void) =>
        listeners.add(listener),
      removeEventListener: (_type: string, listener: () => void) =>
        listeners.delete(listener),
    })),
  );
  return {
    set(next: boolean) {
      state.reduce = next;
      act(() => listeners.forEach((listener) => listener()));
    },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
});

describe("route transition (RF-14, RF-01)", () => {
  it("does not animate the first load", () => {
    renderAt("/");
    expect(phase()).toBe("idle");
    expect(screen.getByText("home")).toBeInTheDocument();
    for (const band of bands()) {
      expect(gsap.getTweensOf(band)).toHaveLength(0);
    }
  });

  it("keeps the old page under the bands, swaps, then reveals the new one", async () => {
    const user = userEvent.setup();
    renderAt("/");
    const started = performance.now();
    await user.click(screen.getByRole("link", { name: "Central técnica" }));
    expect(phase()).toBe("covering");
    expect(screen.getByText("home")).toBeInTheDocument();
    expect(screen.queryByText("central")).not.toBeInTheDocument();

    expect(await screen.findByText("central")).toBeInTheDocument();
    const swapped = performance.now() - started;
    expect(swapped).toBeLessThan(600);
    expect(screen.queryByText("home")).not.toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveFocus();
    expect(phase()).toBe("revealing");

    await waitFor(() => expect(phase()).toBe("idle"), { timeout: 2_000 });
    expect(performance.now() - started).toBeLessThan(1_100);
    for (const band of bands()) {
      expect(gsap.getProperty(band, "scaleX")).toBe(0);
    }
  });

  it("covers from the left with the accent band first and the ink band after", async () => {
    const user = userEvent.setup();
    renderAt("/");
    await user.click(screen.getByRole("link", { name: "Central técnica" }));
    const [accent, ink] = bands();
    expect(accent).toHaveClass("route-band--accent");
    expect(ink).toHaveClass("route-band--ink");
    await waitFor(
      () => {
        expect(gsap.getProperty(accent, "scaleX")).toBeGreaterThan(0.3);
      },
      { timeout: 1_000 },
    );
    expect(accent.style.transformOrigin).toBe("0% 50%");
    expect(Number(gsap.getProperty(accent, "scaleX"))).toBeGreaterThanOrEqual(
      Number(gsap.getProperty(ink, "scaleX")),
    );
    await screen.findByText("central");
    await waitFor(() => expect(phase()).toBe("idle"), { timeout: 2_000 });
    expect(accent.style.transformOrigin).toBe("100% 50%");
  });

  it("goes to the top and focuses <main> only after the swap", async () => {
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    Object.defineProperty(window, "scrollY", {
      value: 400,
      configurable: true,
    });
    const user = userEvent.setup();
    renderAt("/");
    await user.click(screen.getByRole("link", { name: "Central técnica" }));
    expect(scrollTo).not.toHaveBeenCalled();
    expect(screen.getByRole("main")).not.toHaveFocus();
    await screen.findByText("central");
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "instant" });
    expect(screen.getByRole("main")).toHaveFocus();
  });

  it("finishes at the latest destination when navigation happens mid-cover", async () => {
    const user = userEvent.setup();
    renderAt("/");
    await user.click(screen.getByRole("link", { name: "Projetos" }));
    expect(phase()).toBe("covering");
    await user.click(screen.getByRole("link", { name: "Seja um cliente" }));
    expect(await screen.findByText("seja-cliente")).toBeInTheDocument();
    expect(screen.queryByText("projetos")).not.toBeInTheDocument();
    await waitFor(() => expect(phase()).toBe("idle"), { timeout: 2_000 });
    for (const band of bands()) {
      expect(gsap.getProperty(band, "scaleX")).toBe(0);
    }
    expect(document.querySelectorAll("main p")).toHaveLength(1);
  });

  it("covers again when navigation happens while revealing", async () => {
    const user = userEvent.setup();
    renderAt("/");
    await user.click(screen.getByRole("link", { name: "Central técnica" }));
    await screen.findByText("central");
    expect(phase()).toBe("revealing");
    await user.click(screen.getByRole("link", { name: "Projetos" }));
    expect(phase()).toBe("covering");
    expect(await screen.findByText("abrir modal")).toBeInTheDocument();
    await waitFor(() => expect(phase()).toBe("idle"), { timeout: 2_000 });
    for (const band of bands()) {
      expect(gsap.getProperty(band, "scaleX")).toBe(0);
    }
  });

  it("returns without a stuck band when navigation goes back to the first page", async () => {
    const user = userEvent.setup();
    renderAt("/");
    await user.click(screen.getByRole("link", { name: "Projetos" }));
    await user.click(screen.getByRole("link", { name: "Início" }));
    await waitFor(() => expect(phase()).toBe("idle"), { timeout: 2_000 });
    expect(screen.getByText("home")).toBeInTheDocument();
    for (const band of bands()) {
      expect(gsap.getProperty(band, "scaleX")).toBe(0);
    }
  });

  it("does not run for the project modal: it stays on the same page", async () => {
    const user = userEvent.setup();
    renderAt("/projetos");
    await user.click(screen.getByRole("link", { name: "abrir modal" }));
    expect(screen.getByText("modal aberto")).toBeInTheDocument();
    expect(phase()).toBe("idle");
    for (const band of bands()) {
      expect(gsap.getTweensOf(band)).toHaveLength(0);
    }
  });

  it("swaps at once, with no band, under reduced motion", async () => {
    controllableMedia(true);
    const user = userEvent.setup();
    renderAt("/");
    await user.click(screen.getByRole("link", { name: "Central técnica" }));
    expect(screen.getByText("central")).toBeInTheDocument();
    expect(phase()).toBe("idle");
    expect(screen.getByRole("main")).toHaveFocus();
    for (const band of bands()) {
      expect(gsap.getTweensOf(band)).toHaveLength(0);
    }
  });

  it("follows a change of the reduced-motion setting without a reload", async () => {
    const media = controllableMedia(false);
    const user = userEvent.setup();
    renderAt("/");
    media.set(true);
    await user.click(screen.getByRole("link", { name: "Central técnica" }));
    expect(screen.getByText("central")).toBeInTheDocument();
    expect(phase()).toBe("idle");

    media.set(false);
    await user.click(screen.getByRole("link", { name: "Início" }));
    expect(phase()).toBe("covering");
    expect(await screen.findByText("home")).toBeInTheDocument();
    await waitFor(() => expect(phase()).toBe("idle"), { timeout: 2_000 });
  });

  it("keeps the header and the footer out of the bands", () => {
    renderAt("/");
    const body = document.querySelector(".site-body")!;
    expect(body.contains(document.querySelector(".route-bands"))).toBe(true);
    expect(body.contains(document.querySelector(".site-header"))).toBe(false);
    expect(body.contains(document.querySelector(".site-footer"))).toBe(false);
  });
});
