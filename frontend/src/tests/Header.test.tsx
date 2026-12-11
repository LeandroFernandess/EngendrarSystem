import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import Header from "../components/Header";
import { NAV_ITEMS } from "../app/navItems";

/** Renders the header with `route` as the current location. */
function renderHeader(route: string) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <Header />
    </MemoryRouter>,
  );
}

describe("Header (RF-01)", () => {
  it("renders the four nav items in the defined order (no Contato)", () => {
    renderHeader("/");
    const labels = NAV_ITEMS.map((item) => item.label);
    expect(labels).toEqual([
      "Início",
      "Projetos",
      "Central técnica",
      "Seja um cliente",
    ]);
    expect(
      screen.queryByRole("link", { name: "Contato" }),
    ).not.toBeInTheDocument();
    let previousIndex = -1;
    for (const label of labels) {
      const link = screen.getByRole<HTMLAnchorElement>("link", { name: label });
      const currentIndex = Array.from(
        document.querySelectorAll<HTMLAnchorElement>("a"),
      ).indexOf(link);
      expect(currentIndex).toBeGreaterThan(previousIndex);
      previousIndex = currentIndex;
    }
  });

  it("marks the current route with aria-current=page", () => {
    renderHeader("/projetos");
    const active = screen.getByRole("link", { name: "Projetos" });
    expect(active).toHaveAttribute("aria-current", "page");
    const other = screen.getByRole("link", { name: "Início" });
    expect(other).not.toHaveAttribute("aria-current");
  });

  it("home item is active only on /", () => {
    renderHeader("/");
    expect(screen.getByRole("link", { name: "Início" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("home item is not active on a nested route", () => {
    renderHeader("/central-tecnica");
    expect(screen.getByRole("link", { name: "Início" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("renders the CTA pointing to /seja-cliente", () => {
    renderHeader("/");
    const cta = screen.getByRole("link", { name: /Solicitar orçamento/ });
    expect(cta).toHaveAttribute("href", "/seja-cliente");
  });

  it("renders the mobile menu toggle with aria-controls", () => {
    renderHeader("/");
    const button = screen.getByRole("button", { name: /Menu/ });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveAttribute("aria-controls", "menu-mobile");
  });
});
