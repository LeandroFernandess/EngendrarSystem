import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import gsap from "gsap";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ProjectModal from "../components/ProjectModal";
import type { ProjectDetail } from "../lib/projects";

const dispose = vi.fn();
const initViewer3D = vi.fn(() => Promise.resolve({ dispose }));
vi.mock("../features/viewer", () => ({
  initViewer3D: (...args: unknown[]) =>
    (initViewer3D as (...a: unknown[]) => unknown)(...args),
}));

const DETAIL: ProjectDetail = {
  slug: "garfo-paleteiro",
  title: "Garfo Paleteiro",
  summary: "Implemento para cargas paletizadas.",
  technical: "Estrutura dimensionada.",
  solves: "Reduz o transporte manual.",
  description: "Projetado para operações de elevação.",
  cover: {
    url: "/static/projects/cover.webp",
    width: 800,
    height: 600,
    alt: "Capa",
  },
  model_url: "/static/projects/1/model.glb",
  images: [
    {
      url: "/static/projects/a.webp",
      width: 800,
      height: 600,
      alt: "Imagem A",
    },
    {
      url: "/static/projects/b.webp",
      width: 800,
      height: 600,
      alt: "Imagem B",
    },
  ],
};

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

/** Renders the modal inside a router, since it links to the form page. */
function renderModal(
  props: Partial<React.ComponentProps<typeof ProjectModal>>,
) {
  const onClose = vi.fn();
  const onExited = vi.fn();
  const utils = render(
    <MemoryRouter>
      <ProjectModal
        detail={DETAIL}
        onClose={onClose}
        onExited={onExited}
        {...props}
      />
    </MemoryRouter>,
  );
  return { ...utils, onClose, onExited };
}

/** Waits until no GSAP animation is left running. */
async function settled() {
  await waitFor(
    () =>
      expect(gsap.globalTimeline.getChildren(false, true, true)).toHaveLength(
        0,
      ),
    { timeout: 3_000 },
  );
}

beforeEach(() => {
  initViewer3D.mockClear();
  dispose.mockClear();
  document.documentElement.style.setProperty("--duration-modal-in", "40ms");
  document.documentElement.style.setProperty("--duration-modal-out", "40ms");
  document.documentElement.style.setProperty("--duration-tab", "40ms");
});

afterEach(() => {
  for (const name of [
    "--duration-modal-in",
    "--duration-modal-out",
    "--duration-tab",
  ]) {
    document.documentElement.style.removeProperty(name);
  }
  vi.unstubAllGlobals();
});

describe("project modal (RF-04, D-19)", () => {
  it("is one dialog from loading to loaded: it is not mounted again", () => {
    const { rerender } = render(
      <MemoryRouter>
        <ProjectModal detail={null} onClose={() => undefined} />
      </MemoryRouter>,
    );
    const dialog = screen.getByRole("dialog", { name: "Carregando projeto" });
    rerender(
      <MemoryRouter>
        <ProjectModal detail={DETAIL} onClose={() => undefined} />
      </MemoryRouter>,
    );
    const loaded = screen.getByRole("dialog", { name: "Garfo Paleteiro" });
    expect(loaded).toBe(dialog);
  });

  it("rises in: the card starts hidden and displaced, then rests", async () => {
    renderModal({});
    const card = screen.getByRole("dialog");
    expect(gsap.getProperty(card, "opacity")).toBeLessThan(1);
    expect(Number(gsap.getProperty(card, "y"))).toBeGreaterThan(0);
    await settled();
    expect(card.style.opacity).toBe("1");
    expect(card.style.transform).toBe("");
  });

  it("does not animate when the page opened straight on the project", () => {
    renderModal({ animateIn: false });
    const card = screen.getByRole("dialog");
    expect(gsap.getTweensOf(card)).toHaveLength(0);
    expect(card.style.opacity).toBe("");
  });

  it("plays the exit when the route leaves and then tells the page", async () => {
    const { rerender, onExited } = renderModal({ animateIn: false });
    rerender(
      <MemoryRouter>
        <ProjectModal
          detail={DETAIL}
          onClose={() => undefined}
          onExited={onExited}
          closing
        />
      </MemoryRouter>,
    );
    const card = screen.getByRole("dialog");
    expect(gsap.getTweensOf(card).length).toBeGreaterThan(0);
    await waitFor(() => expect(onExited).toHaveBeenCalledTimes(1));
    expect(card.style.opacity).toBe("0");
  });

  it("asks to close with the cross, the backdrop and Escape", async () => {
    const user = userEvent.setup();
    const { onClose, container } = renderModal({ animateIn: false });
    await user.click(screen.getByRole("button", { name: "Fechar" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    await user.click(container.querySelector(".project-modal")!);
    expect(onClose).toHaveBeenCalledTimes(2);
    await user.click(screen.getByRole("dialog"));
    expect(onClose).toHaveBeenCalledTimes(2);
    screen.getByRole("button", { name: "Fechar" }).focus();
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it("builds the cross as a round control with a single accessible name", () => {
    renderModal({ animateIn: false });
    const close = screen.getByRole("button", { name: "Fechar" });
    expect(close).toHaveClass("dot-btn");
    expect(close.querySelector(".dot-fill")).not.toBeNull();
    expect(close.querySelector(".dot-glyph")).toHaveAttribute(
      "data-spin",
      "true",
    );
    expect(close.querySelector(".dot-glyph__on")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
  });

  it("waits for the card to finish rising before it builds the 3D viewer", async () => {
    renderModal({});
    expect(initViewer3D).not.toHaveBeenCalled();
    await waitFor(() => expect(initViewer3D).toHaveBeenCalledTimes(1));
  });

  it("creates the viewer at once on a direct open", async () => {
    renderModal({ animateIn: false });
    await waitFor(() => expect(initViewer3D).toHaveBeenCalledTimes(1));
  });

  it("switches the tab: the indicator follows and the images panel replaces the model", async () => {
    const user = userEvent.setup();
    renderModal({ animateIn: false });
    const model = screen.getByRole("tab", { name: "Modelo 3D" });
    const images = screen.getByRole("tab", { name: "Imagens" });
    expect(model).toHaveAttribute("aria-selected", "true");
    await user.click(images);
    expect(images).toHaveAttribute("aria-selected", "true");
    expect(model).toHaveAttribute("aria-selected", "false");
    await waitFor(() =>
      expect(document.querySelector(".project-modal__gallery")).not.toBeNull(),
    );
    await settled();
    expect(document.querySelector(".project-modal__viewer")).toBeNull();
    expect(dispose).toHaveBeenCalled();
    expect(document.querySelectorAll("#panel-media")).toHaveLength(1);
  });

  it("keeps one panel and no tween after five quick switches", async () => {
    const user = userEvent.setup();
    renderModal({ animateIn: false });
    const model = screen.getByRole("tab", { name: "Modelo 3D" });
    const images = screen.getByRole("tab", { name: "Imagens" });
    for (let index = 0; index < 5; index += 1) {
      await user.click(index % 2 === 0 ? images : model);
    }
    await user.click(images);
    await waitFor(
      () => {
        const panel = document.getElementById("panel-media")!;
        expect(
          document.querySelector(".project-modal__gallery"),
        ).not.toBeNull();
        expect(gsap.getTweensOf(panel)).toHaveLength(0);
        expect(panel.style.opacity).toBe("1");
      },
      { timeout: 3_000 },
    );
    expect(document.querySelectorAll("#panel-media")).toHaveLength(1);
    expect(images).toHaveAttribute("aria-selected", "true");
  });

  it("builds the viewer again only after the model panel is back", async () => {
    const user = userEvent.setup();
    renderModal({ animateIn: false });
    await waitFor(() => expect(initViewer3D).toHaveBeenCalledTimes(1));
    await user.click(screen.getByRole("tab", { name: "Imagens" }));
    await settled();
    await user.click(screen.getByRole("tab", { name: "Modelo 3D" }));
    await waitFor(() => expect(initViewer3D).toHaveBeenCalledTimes(2));
  });

  it("with reduced motion, fades only: no displacement, no scale", async () => {
    reduceMotion();
    const user = userEvent.setup();
    renderModal({});
    const card = screen.getByRole("dialog");
    expect(Number(gsap.getProperty(card, "y"))).toBe(0);
    expect(Number(gsap.getProperty(card, "scale"))).toBe(1);
    await settled();
    await user.click(screen.getByRole("tab", { name: "Imagens" }));
    const panel = document.getElementById("panel-media")!;
    expect(Number(gsap.getProperty(panel, "x"))).toBe(0);
    await settled();
    expect(Number(gsap.getProperty(panel, "x"))).toBe(0);
  });

  describe("loss of the WebGL context (RF-04)", () => {
    const NOTICE = "Não foi possível exibir o modelo 3D neste aparelho.";

    /** Opens the modal on the model tab and returns the callback given to the viewer. */
    async function openAndGetLossCallback(
      props: Partial<React.ComponentProps<typeof ProjectModal>> = {},
    ) {
      renderModal({ animateIn: false, ...props });
      await waitFor(() => expect(initViewer3D).toHaveBeenCalledTimes(1));
      const options = (initViewer3D.mock.calls[0] as unknown[])[2] as {
        onContextLost?: () => void;
      };
      expect(options.onContextLost).toBeTypeOf("function");
      return options.onContextLost!;
    }

    it("names the viewer with a role that allows a label (axe aria-prohibited-attr)", async () => {
      renderModal({ animateIn: false });
      const viewer = await screen.findByRole("group", {
        name: "Modelo 3D de Garfo Paleteiro",
      });
      expect(viewer).toHaveClass("project-modal__viewer");
    });

    it("shows the images tab with the notice, and no model tab or empty canvas", async () => {
      const lost = await openAndGetLossCallback();
      expect(screen.queryByText(NOTICE)).toBeNull();
      act(() => lost());
      expect(await screen.findByText(NOTICE)).toBeInTheDocument();
      expect(screen.getByRole("img", { name: "Imagem A" })).toBeVisible();
      expect(screen.queryByRole("tab", { name: "Modelo 3D" })).toBeNull();
      expect(document.querySelector(".project-modal__viewer")).toBeNull();
      expect(document.querySelector("canvas")).toBeNull();
    });

    it("announces the notice politely", async () => {
      const lost = await openAndGetLossCallback();
      act(() => lost());
      expect(
        (await screen.findByText(NOTICE)).closest("[role]"),
      ).toHaveAttribute("role", "status");
    });

    it("falls back to the cover when the project has no images", async () => {
      const lost = await openAndGetLossCallback({
        detail: { ...DETAIL, images: [] },
      });
      act(() => lost());
      expect(await screen.findByText(NOTICE)).toBeInTheDocument();
      expect(screen.getByRole("img", { name: "Capa" })).toHaveAttribute(
        "src",
        "/static/projects/cover.webp",
      );
    });

    it("does not create the viewer again after the loss", async () => {
      const lost = await openAndGetLossCallback();
      act(() => lost());
      await screen.findByText(NOTICE);
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(initViewer3D).toHaveBeenCalledTimes(1);
    });

    it("keeps the dialog usable: the cross still asks to close", async () => {
      const user = userEvent.setup();
      const { onClose } = renderModal({ animateIn: false });
      await waitFor(() => expect(initViewer3D).toHaveBeenCalledTimes(1));
      const options = (initViewer3D.mock.calls[0] as unknown[])[2] as {
        onContextLost: () => void;
      };
      act(() => options.onContextLost());
      await screen.findByText(NOTICE);
      await user.click(screen.getByRole("button", { name: "Fechar" }));
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  it("shows the tabs only when there is a model and images", () => {
    renderModal({
      animateIn: false,
      detail: { ...DETAIL, model_url: null },
    });
    expect(screen.queryByRole("tab")).toBeNull();
  });
});
