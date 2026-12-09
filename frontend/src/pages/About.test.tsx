import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import About from "./About";

/** Renders the home page inside a memory router. */
function renderAbout() {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <About />
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("About (RF-02)", () => {
  it("renders the seven sections in the defined order", () => {
    renderAbout();
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(h1).toHaveTextContent("Projetos que conectam ideias à fabricação.");

    const expectedH2 = [
      "Serviços que conectam engenharia, operação e fabricação",
      "Público atendido",
      "Parcerias",
      "Diferenciais",
      "Compromisso",
    ];
    const headings = Array.from(document.querySelectorAll("h2")).map((h) =>
      h.textContent?.trim(),
    );
    const positions = expectedH2.map((t) => headings.indexOf(t));
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  it("renders the hero CTAs to /seja-cliente and /projetos", () => {
    renderAbout();
    expect(
      screen.getAllByRole("link", { name: "Quero ser cliente" })[0],
    ).toHaveAttribute("href", "/seja-cliente");
    expect(screen.getByRole("link", { name: "Ver projetos" })).toHaveAttribute(
      "href",
      "/projetos",
    );
  });

  it("renders the final section with both CTAs", () => {
    renderAbout();
    const cta = screen.getAllByRole("link", { name: "Quero ser cliente" });
    expect(cta).toHaveLength(2);
    expect(
      screen.getByRole("link", { name: "Falar com a Engendrar" }),
    ).toHaveAttribute("href", "/api/whatsapp/?origem=geral");
  });

  it("shows up to three published projects with covers inside the services section", async () => {
    const project = (n: number) => ({
      slug: `projeto-${n}`,
      title: `Projeto ${n}`,
      summary: "",
      cover: {
        url: `/media/${n}.webp`,
        width: 800,
        height: 600,
        alt: `Projeto ${n}`,
      },
      model_url: null,
    });
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) =>
        Promise.resolve(
          url.startsWith("/api/projects/")
            ? new Response(JSON.stringify([1, 2, 3, 4].map(project)), {
                status: 200,
              })
            : new Response("[]", { status: 200 }),
        ),
      ),
    );
    renderAbout();
    expect(
      await screen.findByRole("link", { name: "Projeto 1" }),
    ).toHaveAttribute("href", "/projetos/projeto-1");
    expect(
      screen.queryByRole("link", { name: "Projeto 4" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Ver todos os projetos" }),
    ).toHaveAttribute("href", "/projetos");
  });

  it("renders the hero assembly as one labelled illustration with step controls", () => {
    renderAbout();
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
    expect(document.querySelector('img[src*="hero-"]')).toBeNull();
  });

  it("lets the visitor jump to a step and toggle the exploded view", async () => {
    const user = userEvent.setup();
    renderAbout();
    const stage = document.querySelector(".asm-stage")!;
    await user.click(screen.getByRole("button", { name: /Etapa 2: Mancal/ }));
    expect(
      screen.getByRole("button", { name: /Etapa 2: Mancal/ }),
    ).toHaveAttribute("aria-current", "step");
    expect(stage).toHaveAttribute("data-step", "2");
    const toggle = screen.getByRole("button", { name: "Vista explodida" });
    await user.click(toggle);
    expect(stage).toHaveAttribute("data-exploded", "true");
    expect(stage).toHaveAttribute("data-step", "5");
    expect(
      screen.getByRole("button", { name: "Montar conjunto" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("shows the assembly complete, without autoplay, with reduced motion", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({
        matches: query.includes("reduce"),
        media: query,
        addEventListener() {},
        removeEventListener() {},
      })),
    );
    renderAbout();
    expect(document.querySelector(".asm-stage")).toHaveAttribute(
      "data-step",
      "5",
    );
  });

  it("shows the six services from the API when it succeeds", async () => {
    const services = [
      {
        code: "mechanical_design",
        name: "Projetos mecânicos",
        description: "",
      },
      { code: "modeling_detailing", name: "Modelagem 3D", description: "" },
      {
        code: "components_assemblies",
        name: "Componentes e conjuntos",
        description: "",
      },
      {
        code: "steel_structures",
        name: "Estruturas metálicas",
        description: "",
      },
      {
        code: "bom_documentation",
        name: "Listas de materiais",
        description: "",
      },
      { code: "technical_support", name: "Apoio técnico", description: "" },
    ];
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) =>
        Promise.resolve(
          url.startsWith("/api/services/")
            ? new Response(JSON.stringify(services), { status: 200 })
            : new Response("[]", { status: 200 }),
        ),
      ),
    );
    renderAbout();
    await waitFor(() =>
      expect(screen.getByText("Apoio técnico")).toBeInTheDocument(),
    );
    expect(screen.getByText("Projetos mecânicos")).toBeInTheDocument();
  });

  it("falls back to the embedded six services when the API fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    renderAbout();
    await waitFor(() =>
      expect(
        screen.getByText(
          "Desenvolvimento de projetos mecânicos, máquinas e dispositivos",
        ),
      ).toBeInTheDocument(),
    );
    expect(screen.queryByText(/erro/i)).not.toBeInTheDocument();
    expect(
      screen.getByText(
        "Apoio técnico às equipes de engenharia e manutenção industrial",
      ),
    ).toBeInTheDocument();
  });
});
