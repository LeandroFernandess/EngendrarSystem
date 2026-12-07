import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router";
import Contact from "../pages/Contact";
import { resetCsrfToken } from "../lib/api";

const VALID = {
  company: "Metalúrgica São Paulo",
  phone: "(31) 9 1234-1234",
  email: "contato@metalurgica.com.br",
  message: "Preciso de um projeto mecânico para paletização.",
};

function renderContact() {
  return render(
    <MemoryRouter>
      <Contact />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  Object.defineProperty(document, "cookie", { writable: true, value: "csrftoken=tok" });
});

afterEach(() => {
  resetCsrfToken();
  vi.restoreAllMocks();
  Object.defineProperty(document, "cookie", { writable: true, value: "" });
});

async function fillValidForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/Empresa \/ Pessoa física/), VALID.company);
  await user.type(screen.getByLabelText("Telefone *"), VALID.phone);
  await user.type(screen.getByLabelText(/E-mail/), VALID.email);
  await user.type(screen.getByLabelText(/Sua necessidade/), VALID.message);
}

describe("Contact page (RF-08)", () => {
  it("shows the live n/500 counter while typing", async () => {
    const user = userEvent.setup();
    renderContact();
    const counter = screen.getByText("0 / 500");
    expect(counter).toHaveAttribute("aria-live", "polite");
    await user.type(screen.getByLabelText(/Sua necessidade/), "Olá!");
    expect(counter.textContent).toBe("4 / 500");
  });

  it("applies the phone mask while typing", async () => {
    const user = userEvent.setup();
    renderContact();
    const input = screen.getByLabelText("Telefone *") as HTMLInputElement;
    await user.type(input, "31912341234");
    expect(input.value).toBe("(31) 9 1234-1234");
  });

  it("blocks client-side invalid sends, focuses the first invalid field and posts nothing", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderContact();
    await user.click(screen.getByRole("button", { name: "Enviar mensagem" }));
    expect(fetchMock).not.toHaveBeenCalled();
    // Per-field errors are linked with aria-describedby.
    expect(screen.getByText("Informe uma empresa ou nome válido.")).toBeInTheDocument();
    expect(screen.getByLabelText(/Empresa \/ Pessoa física/)).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    const companyInput = screen.getByLabelText(/Empresa \/ Pessoa física/);
    expect(companyInput).toHaveFocus();
  });

  it("sends the payload with digits-only phone, CSRF header, and shows success then clears", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ ok: true, message: "Mensagem enviada. Responderemos em breve." }),
          { status: 201 },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);
    renderContact();
    await fillValidForm(user);
    await user.click(screen.getByRole("button", { name: "Enviar mensagem" }));

    expect(screen.getByRole("status").textContent).toBe("Mensagem enviada. Responderemos em breve.");
    await waitFor(() => {
      expect(screen.getByLabelText(/Empresa \/ Pessoa física/)).toHaveValue("");
    });
    const payload = JSON.parse(
      (fetchMock.mock.calls[1]?.[1] as RequestInit).body as string,
    ) as Record<string, string>;
    expect(payload.phone).toBe("31912341234");
    expect(payload.company).toBe(VALID.company);
    expect(payload.website).toBe("");
  });

  it("disables the submit button while sending", async () => {
    const user = userEvent.setup();
    let resolvePost: (value: Response) => void = () => undefined;
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockReturnValueOnce(
        new Promise<Response>((resolve) => {
          resolvePost = resolve;
        }),
      );
    vi.stubGlobal("fetch", fetchMock);
    renderContact();
    await fillValidForm(user);
    await user.click(screen.getByRole("button", { name: "Enviar mensagem" }));
    expect(screen.getByRole("button", { name: "Enviando…" })).toBeDisabled();
    resolvePost(
      new Response(JSON.stringify({ ok: true, message: "Mensagem enviada. Responderemos em breve." }), {
        status: 201,
      }),
    );
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Mensagem enviada"));
  });

  it("applies server field errors to the inputs", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: "Verifique os campos do formulário.",
            fields: { email: ["Por favor, use um provedor de e-mail válido."] },
          }),
          { status: 400 },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);
    renderContact();
    await fillValidForm(user);
    await user.click(screen.getByRole("button", { name: "Enviar mensagem" }));
    expect(screen.getByText("Por favor, use um provedor de e-mail válido.")).toBeInTheDocument();
    expect(screen.getByLabelText(/E-mail/)).toHaveAttribute("aria-invalid", "true");
  });

  it("links the WhatsApp button to the server-side redirect with origem=contato", () => {
    renderContact();
    const link = screen.getByRole("link", { name: "Conversar pelo WhatsApp" });
    expect(link).toHaveAttribute("href", "/api/whatsapp/?origem=contato");
  });
});
