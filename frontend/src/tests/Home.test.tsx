import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import Home from "../pages/Home";

/** Renders the home page inside a memory router. */
function renderHome() {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <Home />
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Home (RF-02)", () => {
  it("renders the seven sections in the defined order", () => {
    renderHome();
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
    renderHome();
    expect(
      screen.getAllByRole("link", { name: "Quero ser cliente" })[0],
    ).toHaveAttribute("href", "/seja-cliente");
    expect(screen.getByRole("link", { name: "Ver projetos" })).toHaveAttribute(
      "href",
      "/projetos",
    );
  });

  it("renders the final section with both CTAs", () => {
    renderHome();
    const cta = screen.getAllByRole("link", { name: "Quero ser cliente" });
    expect(cta).toHaveLength(2);
    const whatsapp = screen.getByRole("link", {
      name: "Falar com a Engendrar",
    });
    expect(whatsapp).toHaveAttribute("href", "/api/whatsapp/?origem=geral");
    expect(whatsapp).toHaveAttribute("target", "_blank");
    expect(whatsapp).toHaveAttribute("rel", "noopener");
  });

  it("shows up to three published projects with covers inside the services section", async () => {
    const project = (n: number) => ({
      slug: `projeto-${n}`,
      title: `Projeto ${n}`,
      summary: "",
      cover: {
        url: `/static/projects/${n}.webp`,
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
    renderHome();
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

  it("keeps the 2.5D assembly off the home page", () => {
    renderHome();
    expect(document.querySelector(".asm")).toBeNull();
    expect(
      screen.queryByRole("list", { name: "Etapas da montagem" }),
    ).toBeNull();
  });

  it("shows no hero photo without the shell data", () => {
    renderHome();
    expect(document.querySelector(".home-hero__media")).toBeNull();
    expect(screen.getByRole("heading", { level: 1 })).toBeVisible();
  });

  it("renders the hero photo as a decorative picture built from the shell data", () => {
    const data = {
      crops: [
        {
          name: "mobile",
          media: "(max-width: 640px)",
          sizes: "100vw",
          avif: "/static/m-480.avif 480w, /static/m-720.avif 720w",
          webp: "/static/m-480.webp 480w, /static/m-720.webp 720w",
        },
        {
          name: "desktop",
          media: "(min-width: 641px)",
          sizes: "100vw",
          avif: "/static/d-1280.avif 1280w",
          webp: "/static/d-1280.webp 1280w",
        },
      ],
      src: "/static/d-1920.webp",
      width: 2496,
      height: 1664,
    };
    const script = document.createElement("script");
    script.id = "hero-images";
    script.type = "application/json";
    script.textContent = JSON.stringify(data);
    document.body.append(script);
    try {
      renderHome();
      const sources = Array.from(document.querySelectorAll("picture source"));
      expect(sources.map((node) => node.getAttribute("type"))).toEqual([
        "image/avif",
        "image/webp",
        "image/avif",
        "image/webp",
      ]);
      expect(sources[0]).toHaveAttribute("media", "(max-width: 640px)");
      expect(sources[0]).toHaveAttribute("sizes", "100vw");
      expect(sources[2]).toHaveAttribute("srcset", "/static/d-1280.avif 1280w");
      const image =
        document.querySelector<HTMLImageElement>(".home-hero__image")!;
      expect(image).toHaveAttribute("alt", "");
      expect(image).toHaveAttribute("width", "2496");
      expect(image).toHaveAttribute("height", "1664");
      expect(image).toHaveAttribute("fetchpriority", "high");
      expect(image).toHaveAttribute("decoding", "async");
      expect(image).not.toHaveAttribute("loading");
      expect(screen.queryByRole("img")).toBeNull();
    } finally {
      script.remove();
    }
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
    renderHome();
    await waitFor(() =>
      expect(screen.getByText("Apoio técnico")).toBeInTheDocument(),
    );
    expect(screen.getByText("Projetos mecânicos")).toBeInTheDocument();
  });

  it("falls back to the embedded six services when the API fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    renderHome();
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
