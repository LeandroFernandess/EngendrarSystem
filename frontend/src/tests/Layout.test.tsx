import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";
import Layout from "../app/Layout";

/** Renders the layout and its routes starting at `initialEntry`. */
function renderAt(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<p>home</p>} />
          <Route path="/seja-cliente" element={<p>seja-cliente</p>} />
          <Route path="/central-tecnica" element={<p>central</p>} />
          <Route path="/projetos" element={<p>projetos</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe("Layout (RF-01)", () => {
  it("renders the skip link before the header, targeting <main>", () => {
    renderAt("/");
    const skipLink = screen.getByRole("link", {
      name: "Pular para o conteúdo",
    });
    const allLinks = document.querySelectorAll("a");
    expect(allLinks[0]).toBe(skipLink);
    expect(skipLink).toHaveAttribute("href", "#conteudo");
    const main = screen.getByRole("main");
    expect(main).toHaveAttribute("id", "conteudo");
    expect(main).toHaveAttribute("tabindex", "-1");
  });

  it("moves focus to <main> on route change", async () => {
    const user = userEvent.setup();
    renderAt("/");
    const main = screen.getByRole("main");
    expect(document.activeElement).not.toBe(main);
    await user.click(screen.getByRole("link", { name: "Central técnica" }));
    expect(await screen.findByText("central")).toBeInTheDocument();
    expect(document.activeElement).toBe(main);
  });

  it.each([
    ["/#contact", "seja-cliente"],
    ["/#contato", "seja-cliente"],
    ["/#projects", "projetos"],
    ["/#projetos", "projetos"],
    ["/#about", "home"],
    ["/#sobre", "home"],
    ["/#services", "home"],
    ["/#servicos", "home"],
  ])("redirects legacy anchor %s on mount", (entry, expectedText) => {
    renderAt(entry);
    expect(screen.getByText(expectedText)).toBeInTheDocument();
  });
});
