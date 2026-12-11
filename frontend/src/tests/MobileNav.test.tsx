import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";
import MobileNav from "../components/MobileNav";

/** Finds the open menu panel (fails the test when it is closed). */
function getPanel(): HTMLElement {
  const panel = document.getElementById("menu-mobile");
  if (!panel) throw new Error("menu panel not rendered");
  return panel;
}

/** Renders the mobile navigation inside a memory router. */
function renderNav() {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <MobileNav />
    </MemoryRouter>,
  );
}

describe("MobileNav (RF-01, RNF-04)", () => {
  it("opens with aria-expanded=true and moves focus to the first link", async () => {
    const user = userEvent.setup();
    renderNav();
    const button = screen.getByRole("button", { name: /Menu/ });
    await user.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    const firstLink = within(getPanel()).getAllByRole("link")[0];
    expect(firstLink).toHaveFocus();
    expect(firstLink).toHaveTextContent("Início");
  });

  it("closes with Escape and returns focus to the toggle button", async () => {
    const user = userEvent.setup();
    renderNav();
    const button = screen.getByRole("button", { name: /Menu/ });
    await user.click(button);
    fireEvent.keyDown(getPanel(), { key: "Escape" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveFocus();
    expect(document.getElementById("menu-mobile")).toBeNull();
  });

  it("traps focus while open: Tab on the last element returns to the first", async () => {
    const user = userEvent.setup();
    renderNav();
    await user.click(screen.getByRole("button", { name: /Menu/ }));
    const panel = getPanel();
    const focusables = within(panel).getAllByRole("link");
    const last = focusables[focusables.length - 1];
    last.focus();
    fireEvent.keyDown(panel, { key: "Tab" });
    expect(document.activeElement).toBe(focusables[0]);
  });

  it("traps focus backwards: Shift+Tab on the first element goes to the last", async () => {
    const user = userEvent.setup();
    renderNav();
    await user.click(screen.getByRole("button", { name: /Menu/ }));
    const panel = getPanel();
    const focusables = within(panel).getAllByRole("link");
    focusables[0].focus();
    fireEvent.keyDown(panel, { key: "Tab", shiftKey: true });
    const last = focusables[focusables.length - 1];
    expect(document.activeElement).toBe(last);
  });

  it("closes when a navigation link is clicked", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="/" element={<MobileNav />} />
          <Route path="/central-tecnica" element={<p>Central</p>} />
        </Routes>
      </MemoryRouter>,
    );
    await user.click(screen.getByRole("button", { name: /Menu/ }));
    const panel = getPanel();
    await user.click(
      within(panel).getByRole("link", { name: "Central técnica" }),
    );
    expect(await screen.findByText("Central")).toBeInTheDocument();
    expect(document.getElementById("menu-mobile")).toBeNull();
  });
});
