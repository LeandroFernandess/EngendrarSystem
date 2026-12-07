import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import Layout from "../app/Layout";

/** Floating WhatsApp button, global in the layout (RF-01, RF-09). */
describe("WhatsAppButton (RF-01)", () => {
  it("renders on every route with the server-side redirect and no number", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Layout />
      </MemoryRouter>,
    );
    const button = screen.getByRole("link", { name: "Conversar pelo WhatsApp" });
    expect(button).toHaveAttribute("href", "/api/whatsapp/?origem=geral");
    // The number must never be embedded in the HTML (RF-09).
    expect(document.body.textContent).not.toMatch(/\d{10,15}/);
    expect(button.querySelector("svg")).not.toBeNull();
  });
});
