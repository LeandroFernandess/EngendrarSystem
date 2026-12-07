import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import About from "./About";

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
    expect(screen.getAllByRole("link", { name: "Quero ser cliente" })[0]).toHaveAttribute(
      "href",
      "/seja-cliente",
    );
    expect(screen.getByRole("link", { name: "Ver projetos" })).toHaveAttribute("href", "/projetos");
  });

  it("renders the final section with both CTAs", () => {
    renderAbout();
    const cta = screen.getAllByRole("link", { name: "Quero ser cliente" });
    expect(cta).toHaveLength(2); // hero + final section
    expect(screen.getByRole("link", { name: "Falar com a Engendrar" })).toHaveAttribute(
      "href",
      "/contato",
    );
  });

  it("renders the hero image variants with explicit dimensions", () => {
    renderAbout();
    const img = screen.getByRole("img");
    expect(img).toHaveAttribute("src", "/static/hero-desktop.webp");
    expect(img).toHaveAttribute("width", "1536");
    expect(img).toHaveAttribute("height", "1024");
    expect(img).toHaveAttribute("fetchpriority", "high");
    const source = img.closest("picture")?.querySelector("source");
    expect(source).toHaveAttribute("srcset", "/static/hero-mobile.webp");
    expect(source).toHaveAttribute("media", "(max-width: 640px)");
  });

  it("shows the six services from the API when it succeeds", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify([
            { code: "mechanical_design", name: "Projetos mecânicos", description: "" },
            { code: "modeling_detailing", name: "Modelagem 3D", description: "" },
            { code: "components_assemblies", name: "Componentes e conjuntos", description: "" },
            { code: "steel_structures", name: "Estruturas metálicas", description: "" },
            { code: "bom_documentation", name: "Listas de materiais", description: "" },
            { code: "technical_support", name: "Apoio técnico", description: "" },
          ]),
          { status: 200 },
        ),
      ),
    );
    renderAbout();
    await waitFor(() => expect(screen.getByText("Apoio técnico")).toBeInTheDocument());
    expect(screen.getByText("Projetos mecânicos")).toBeInTheDocument();
  });

  it("falls back to the embedded six services when the API fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    renderAbout();
    await waitFor(() =>
      expect(
        screen.getByText("Desenvolvimento de projetos mecânicos, máquinas e dispositivos"),
      ).toBeInTheDocument(),
    );
    // No visible error in the card area.
    expect(screen.queryByText(/erro/i)).not.toBeInTheDocument();
    expect(screen.getByText("Apoio técnico às equipes de engenharia e manutenção industrial")).toBeInTheDocument();
  });
});
