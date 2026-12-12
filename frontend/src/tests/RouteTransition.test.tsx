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

/** Reads the phase <main> reports: idle, leaving or arriving. */
function phase(): string | null {
  return screen.getByRole("main").getAttribute("data-route-phase");
}

/** The sections of the page shown in <main>. */
function sections(): HTMLElement[] {
  return Array.from(screen.getByRole("main").children) as HTMLElement[];
}

/** Checks that the page is at rest: visible, in place, no inline leftovers. */
function expectPageAtRest() {
  for (const section of sections()) {
    expect(gsap.getTweensOf(section)).toHaveLength(0);
    expect(section.style.transform).toBe("");
    expect(section.style.opacity).toBe("");
    expect(section.style.visibility).toBe("");
  }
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
    expectPageAtRest();
  });

  it("fades the old page out, swaps, then brings the new one in", async () => {
    const user = userEvent.setup();
    renderAt("/");
    const started = performance.now();
    await user.click(screen.getByRole("link", { name: "Seja um cliente" }));
    expect(phase()).toBe("leaving");
    expect(screen.getByText("home")).toBeInTheDocument();
    expect(screen.queryByText("seja-cliente")).not.toBeInTheDocument();

    expect(await screen.findByText("seja-cliente")).toBeInTheDocument();
    const swapped = performance.now() - started;
    expect(swapped).toBeLessThan(600);
    expect(screen.queryByText("home")).not.toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveFocus();
    expect(phase()).toBe("arriving");

    await waitFor(() => expect(phase()).toBe("idle"), { timeout: 2_000 });
    expect(performance.now() - started).toBeLessThan(1_400);
    expectPageAtRest();
  });

  it("raises and fades the old page, and brings the new one up from below", async () => {
    const user = userEvent.setup();
    renderAt("/");
    const [home] = sections();
    await user.click(screen.getByRole("link", { name: "Seja um cliente" }));
    await waitFor(
      () => {
        expect(Number(gsap.getProperty(home, "opacity"))).toBeLessThan(0.7);
      },
      { timeout: 1_000 },
    );
    expect(Number(gsap.getProperty(home, "y"))).toBeLessThan(0);

    await screen.findByText("seja-cliente");
    const [arriving] = sections();
    expect(Number(gsap.getProperty(arriving, "y"))).toBeGreaterThan(0);
    await waitFor(() => expect(phase()).toBe("idle"), { timeout: 2_000 });
    expectPageAtRest();
  });

  it("goes to the top and focuses <main> only after the swap", async () => {
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    Object.defineProperty(window, "scrollY", {
      value: 400,
      configurable: true,
    });
    const user = userEvent.setup();
    renderAt("/");
    await user.click(screen.getByRole("link", { name: "Seja um cliente" }));
    expect(scrollTo).not.toHaveBeenCalled();
    expect(screen.getByRole("main")).not.toHaveFocus();
    await screen.findByText("seja-cliente");
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "instant" });
    expect(screen.getByRole("main")).toHaveFocus();
  });

  it("finishes at the latest destination when navigation happens mid-leave", async () => {
    const user = userEvent.setup();
    renderAt("/");
    await user.click(screen.getByRole("link", { name: "Projetos" }));
    expect(phase()).toBe("leaving");
    await user.click(screen.getByRole("link", { name: "Seja um cliente" }));
    expect(await screen.findByText("seja-cliente")).toBeInTheDocument();
    expect(screen.queryByText("projetos")).not.toBeInTheDocument();
    await waitFor(() => expect(phase()).toBe("idle"), { timeout: 2_000 });
    expectPageAtRest();
    expect(document.querySelectorAll("main p")).toHaveLength(1);
  });

  it("leaves again when navigation happens while arriving", async () => {
    const user = userEvent.setup();
    renderAt("/");
    await user.click(screen.getByRole("link", { name: "Seja um cliente" }));
    await screen.findByText("seja-cliente");
    expect(phase()).toBe("arriving");
    await user.click(screen.getByRole("link", { name: "Projetos" }));
    expect(phase()).toBe("leaving");
    expect(await screen.findByText("abrir modal")).toBeInTheDocument();
    await waitFor(() => expect(phase()).toBe("idle"), { timeout: 2_000 });
    expectPageAtRest();
  });

  it("returns with the page visible when navigation goes back to the first page", async () => {
    const user = userEvent.setup();
    renderAt("/");
    await user.click(screen.getByRole("link", { name: "Projetos" }));
    await user.click(screen.getByRole("link", { name: "Início" }));
    await waitFor(() => expect(phase()).toBe("idle"), { timeout: 2_000 });
    expect(screen.getByText("home")).toBeInTheDocument();
    expectPageAtRest();
  });

  it("does not run for the project modal: it stays on the same page", async () => {
    const user = userEvent.setup();
    renderAt("/projetos");
    await user.click(screen.getByRole("link", { name: "abrir modal" }));
    expect(screen.getByText("modal aberto")).toBeInTheDocument();
    expect(phase()).toBe("idle");
    expectPageAtRest();
  });

  it("swaps at once, with no movement, under reduced motion", async () => {
    controllableMedia(true);
    const user = userEvent.setup();
    renderAt("/");
    await user.click(screen.getByRole("link", { name: "Seja um cliente" }));
    expect(screen.getByText("seja-cliente")).toBeInTheDocument();
    expect(phase()).toBe("idle");
    expect(screen.getByRole("main")).toHaveFocus();
    expectPageAtRest();
  });

  it("follows a change of the reduced-motion setting without a reload", async () => {
    const media = controllableMedia(false);
    const user = userEvent.setup();
    renderAt("/");
    media.set(true);
    await user.click(screen.getByRole("link", { name: "Seja um cliente" }));
    expect(screen.getByText("seja-cliente")).toBeInTheDocument();
    expect(phase()).toBe("idle");

    media.set(false);
    await user.click(screen.getByRole("link", { name: "Início" }));
    expect(phase()).toBe("leaving");
    expect(await screen.findByText("home")).toBeInTheDocument();
    await waitFor(() => expect(phase()).toBe("idle"), { timeout: 2_000 });
  });

  it("moves only the page: the header and the footer stay still", () => {
    renderAt("/");
    const main = screen.getByRole("main");
    expect(main.contains(document.querySelector(".site-header"))).toBe(false);
    expect(main.contains(document.querySelector(".site-footer"))).toBe(false);
  });
});
