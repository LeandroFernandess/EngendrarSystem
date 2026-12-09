import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import NotFound from "../pages/NotFound";

describe("NotFound (RF-01)", () => {
  it("renders the 404 message and a link back to the home page", () => {
    render(
      <MemoryRouter initialEntries={["/rota-inexistente"]}>
        <NotFound />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole("heading", { name: "Página não encontrada" }),
    ).toBeInTheDocument();
    const back = screen.getByRole("link", {
      name: "Voltar para a página inicial",
    });
    expect(back).toHaveAttribute("href", "/");
  });
});
