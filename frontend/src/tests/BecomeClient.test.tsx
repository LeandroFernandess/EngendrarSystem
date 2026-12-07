import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router";
import BecomeClient from "../pages/BecomeClient";
import { resetCsrfToken } from "../lib/api";

const VALID = {
  cnpj: "11.222.333/0001-81",
  legal_name: "Metalúrgica São Paulo Ltda",
  contact_name: "Ana Ferreira",
  email: "compras@metalurgica.com.br",
  phone: "(31) 9 1234-1234",
  city: "Contagem",
  description:
    "Precisamos de apoio em projetos mecânicos para a linha de montagem com recorrência mensal.",
};

beforeEach(() => {
  Object.defineProperty(document, "cookie", { writable: true, value: "csrftoken=tok" });
  sessionStorage.clear();
});

afterEach(() => {
  resetCsrfToken();
  vi.restoreAllMocks();
  Object.defineProperty(document, "cookie", { writable: true, value: "" });
});

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/seja-cliente"]}>
      <BecomeClient />
    </MemoryRouter>,
  );
}

async function selectOption(user: ReturnType<typeof userEvent.setup>, label: string | RegExp, value: string) {
  await user.selectOptions(screen.getByLabelText(label), value);
}

async function fillValidForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/CNPJ/), VALID.cnpj);
  await user.type(screen.getByLabelText(/Razão social/), VALID.legal_name);
  await user.type(screen.getByLabelText(/Nome do responsável/), VALID.contact_name);
  await user.type(screen.getByLabelText(/E-mail corporativo/), VALID.email);
  await user.type(screen.getByLabelText(/Telefone \/ WhatsApp/), VALID.phone);
  await user.type(screen.getByLabelText(/^Cidade/), VALID.city);
  await selectOption(user, /UF/, "MG");
  await selectOption(user, /Segmento de atuação/, "metalworking");
  await user.click(screen.getByRole("checkbox", { name: /Desenvolvimento de projetos mecânicos/ }));
  await user.click(screen.getByRole("radio", { name: "Recorrente" }));
  await selectOption(user, /Prazo desejado/, "days_30");
  await user.type(screen.getByLabelText(/Descrição da necessidade/), VALID.description);
  await user.click(screen.getByRole("checkbox", { name: /Li e concordo/ }));
}

describe("BecomeClient (RF-10)", () => {
  it("shows the live description counter", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.type(screen.getByLabelText(/Descrição da necessidade/), "Olá!");
    expect(screen.getByText("4 / 2000")).toBeInTheDocument();
  });

  it("blocks invalid sends and focuses the first invalid field", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderPage();
    await user.click(screen.getByRole("button", { name: "Enviar solicitação" }));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/CNPJ/)).toHaveFocus();
  });

  it("sends the payload with the normalized CNPJ and clears the draft after success", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ ok: true, message: "Recebemos sua solicitação. Entraremos em contato em até 1 dia útil." }),
          { status: 201 },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);
    renderPage();
    await fillValidForm(user);
    await user.click(screen.getByRole("button", { name: "Enviar solicitação" }));

    expect(screen.getByRole("status").textContent).toContain("Recebemos sua solicitação");
    const payload = JSON.parse((fetchMock.mock.calls[1]?.[1] as RequestInit).body as string);
    expect(payload.cnpj).toBe("11.222.333/0001-81");
    expect(payload.phone).toBe("31912341234");
    expect(payload.website).toBe("");
    await waitFor(() => {
      expect(sessionStorage.getItem("lead-draft")).toBeNull();
    });
  });

  it("keeps the draft in sessionStorage while filling (RF-10, J1)", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.type(screen.getByLabelText(/Nome do responsável/), "Ana Ferreira");
    await waitFor(() => {
      const draft = JSON.parse(sessionStorage.getItem("lead-draft") ?? "{}");
      expect(draft.contact_name).toBe("Ana Ferreira");
    });
  });

  it("shows segment_other when segment = other (conditional field)", async () => {
    const user = userEvent.setup();
    renderPage();
    expect(screen.queryByLabelText(/Qual segmento\?/)).not.toBeInTheDocument();
    await selectOption(user, /Segmento de atuação/, "other");
    expect(screen.getByLabelText(/Qual segmento\?/)).toBeInTheDocument();
  });

  it("links the WhatsApp CTA to the server-side redirect", () => {
    renderPage();
    expect(screen.getByRole("link", { name: "Conversar pelo WhatsApp" })).toHaveAttribute(
      "href",
      "/api/whatsapp/?origem=seja-cliente",
    );
  });
});
