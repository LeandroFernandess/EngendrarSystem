import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router";
import BecomeClient from "../pages/BecomeClient";
import { resetCsrfToken } from "../lib/api";
import { resetLocalitiesCache } from "../lib/localities";

const MG_CITIES = ["Belo Horizonte", "Contagem", "São João del Rei"];
const SUCCESS =
  "Recebemos sua solicitação e agradecemos o contato. Retornaremos em breve no seu e-mail ou WhatsApp.";

/**
 * Stubs the network by URL, like the real server: IBGE proxy, CSRF
 * bootstrap and the lead POST. `leadResponse` lets a test hold the POST.
 */
function stubNetwork(leadResponse?: () => Promise<Response>) {
  const fetchMock = vi.fn((url: string) => {
    if (url === "/api/localidades/ufs/")
      return Promise.resolve(new Response("[]", { status: 503 }));
    if (url.startsWith("/api/localidades/ufs/MG/municipios/")) {
      return Promise.resolve(
        new Response(JSON.stringify(MG_CITIES), { status: 200 }),
      );
    }
    if (url === "/api/leads/") {
      return leadResponse
        ? leadResponse()
        : Promise.resolve(
            new Response(JSON.stringify({ ok: true, message: SUCCESS }), {
              status: 201,
            }),
          );
    }
    return Promise.resolve(new Response(null, { status: 204 }));
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

/** Lists the calls of the network double that posted a lead. */
function leadCalls(fetchMock: ReturnType<typeof stubNetwork>) {
  const calls = fetchMock.mock.calls as unknown as [string, RequestInit][];
  return calls.filter(([url]) => url === "/api/leads/");
}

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
  Object.defineProperty(document, "cookie", {
    writable: true,
    value: "csrftoken=tok",
  });
  sessionStorage.clear();
  resetLocalitiesCache();
});

afterEach(() => {
  resetCsrfToken();
  vi.restoreAllMocks();
  Object.defineProperty(document, "cookie", { writable: true, value: "" });
});

/** Renders the lead page inside a memory router. */
function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/seja-cliente"]}>
      <BecomeClient />
    </MemoryRouter>,
  );
}

/** Picks an option of a native select by its label. */
async function selectOption(
  user: ReturnType<typeof userEvent.setup>,
  label: string | RegExp,
  value: string,
) {
  await user.selectOptions(screen.getByLabelText(label), value);
}

/** Fills every required field with valid values. */
async function fillValidForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/CNPJ/), VALID.cnpj);
  await user.type(screen.getByLabelText(/Razão social/), VALID.legal_name);
  await user.type(
    screen.getByLabelText(/Nome do responsável/),
    VALID.contact_name,
  );
  await user.type(screen.getByLabelText(/E-mail corporativo/), VALID.email);
  await user.type(screen.getByLabelText(/Telefone \/ WhatsApp/), VALID.phone);
  await selectOption(user, /^UF/, "MG");
  await user.type(screen.getByRole("combobox", { name: /Cidade/ }), VALID.city);
  await selectOption(user, /Segmento de atuação/, "metalworking");
  await user.click(
    screen.getByRole("checkbox", {
      name: /Desenvolvimento de projetos mecânicos/,
    }),
  );
  await user.click(screen.getByRole("radio", { name: "Recorrente" }));
  await selectOption(user, /Prazo desejado/, "days_30");
  await user.type(
    screen.getByLabelText(/Descrição da necessidade/),
    VALID.description,
  );
  await user.click(screen.getByRole("checkbox", { name: /Li e concordo/ }));
}

describe("BecomeClient (RF-10)", () => {
  it("tells below the trade name that the site keeps no copy of the data", async () => {
    renderPage();
    const cnpj = await screen.findByLabelText(/CNPJ/);
    const tradeName = screen.getByLabelText(/Nome fantasia/);
    const note = document.getElementById("lead-data-safety")!;
    expect(
      tradeName.compareDocumentPosition(note) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      screen.queryByText(/Os dados preenchidos abaixo servem/),
    ).not.toBeInTheDocument();
    expect(note).toHaveTextContent("Seus dados estão seguros.");
    expect(note).toHaveTextContent(
      "não ficam guardados em nenhum servidor ou banco de dados do site",
    );
    expect(cnpj.getAttribute("aria-describedby")?.split(" ")).toEqual([
      "lead-data-safety",
      "lead-cnpj-error",
    ]);
  });

  it("shows the live description counter", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.type(screen.getByLabelText(/Descrição da necessidade/), "Olá!");
    expect(screen.getByText("4 / 2000")).toBeInTheDocument();
  });

  it("blocks invalid sends and focuses the first invalid field", async () => {
    const user = userEvent.setup();
    const fetchMock = stubNetwork();
    renderPage();
    await user.click(
      screen.getByRole("button", { name: "Enviar solicitação" }),
    );
    expect(leadCalls(fetchMock)).toHaveLength(0);
    expect(screen.getByLabelText(/CNPJ/)).toHaveFocus();
  });

  it("sends the payload with the normalized CNPJ and clears the draft after success", async () => {
    const user = userEvent.setup();
    const fetchMock = stubNetwork();
    renderPage();
    await fillValidForm(user);
    await user.click(
      screen.getByRole("button", { name: "Enviar solicitação" }),
    );

    expect(document.getElementById("lead-status")!.textContent).toContain(
      "Recebemos sua solicitação",
    );
    const payload = JSON.parse(leadCalls(fetchMock)[0]?.[1]?.body as string);
    expect(payload.state).toBe("MG");
    expect(payload.city).toBe("Contagem");
    expect(payload.cnpj).toBe("11.222.333/0001-81");
    expect(payload.phone).toBe("31912341234");
    expect(payload.website).toBe("");
    await waitFor(() => {
      expect(sessionStorage.getItem("lead-draft")).toBeNull();
    });
  }, 15_000);

  it("keeps the draft in sessionStorage while filling (RF-10, J1)", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.type(
      screen.getByLabelText(/Nome do responsável/),
      "Ana Ferreira",
    );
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

  it("links the WhatsApp CTA to the server-side redirect, in a new tab", () => {
    renderPage();
    const whatsapp = screen.getByRole("link", {
      name: "Conversar pelo WhatsApp",
    });
    expect(whatsapp).toHaveAttribute(
      "href",
      "/api/whatsapp/?origem=seja-cliente",
    );
    expect(whatsapp).toHaveAttribute("target", "_blank");
    expect(whatsapp).toHaveAttribute("rel", "noopener");
  });

  it("keeps the header text, the step panel slot and the form link in the text column (RF-15)", () => {
    renderPage();
    const header = document.querySelector(".page-header--scene");
    expect(header).not.toBeNull();
    const text = header!.querySelector(".page-header__text");
    expect(text?.querySelector("h1")).toHaveTextContent("Seja um cliente");
    expect(text?.querySelector(".ps-panel-slot")).not.toBeNull();
    expect(
      within(text as HTMLElement).getByRole("link", {
        name: "Ir para o formulário",
      }),
    ).toHaveAttribute("href", "#lead-cnpj");
    expect(header!.querySelector(".page-header__scene")).not.toBeNull();
  });

  it("takes the focus to the CNPJ field from the form link", async () => {
    const user = userEvent.setup();
    renderPage();
    const field = screen.getByLabelText(/^CNPJ/);
    field.scrollIntoView = vi.fn();
    await user.click(
      screen.getByRole("link", { name: "Ir para o formulário" }),
    );
    expect(field).toHaveFocus();
  });

  it("lists the cities of the chosen UF and filters them ignoring accents", async () => {
    const user = userEvent.setup();
    stubNetwork();
    renderPage();
    const city = screen.getByRole("combobox", { name: /Cidade/ });
    await selectOption(user, /^UF/, "MG");
    await user.click(city);
    await user.type(city, "sao jo");
    const listbox = await screen.findByRole("listbox", {
      name: "Sugestões de cidade",
    });
    const options = within(listbox).getAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual([
      "São João del Rei",
    ]);
    await user.keyboard("{ArrowDown}{Enter}");
    expect(city).toHaveValue("São João del Rei");
    expect(city).toHaveAttribute("aria-expanded", "false");
  });

  it("keeps the city disabled until a UF is chosen", async () => {
    const user = userEvent.setup();
    stubNetwork();
    renderPage();
    const city = screen.getByRole("combobox", { name: /Cidade/ });
    expect(city).toBeDisabled();
    expect(
      screen.getByText("Selecione a UF para informar a cidade."),
    ).toBeInTheDocument();
    await selectOption(user, /^UF/, "MG");
    expect(city).toBeEnabled();
    await user.type(city, "Contagem");
    await selectOption(user, /^UF/, "");
    expect(city).toBeDisabled();
    expect(city).toHaveValue("");
  });

  it("clears the city when the UF changes", async () => {
    const user = userEvent.setup();
    stubNetwork();
    renderPage();
    await selectOption(user, /^UF/, "MG");
    const city = screen.getByRole("combobox", { name: /Cidade/ });
    await user.type(city, "Contagem");
    await selectOption(user, /^UF/, "SP");
    expect(city).toHaveValue("");
  });

  it("lets the visitor unselect the demand type", async () => {
    const user = userEvent.setup();
    stubNetwork();
    renderPage();
    const recurring = screen.getByRole("radio", { name: "Recorrente" });
    await user.click(recurring);
    expect(recurring).toBeChecked();
    await user.click(recurring);
    expect(recurring).not.toBeChecked();
    expect(screen.getByRole("radio", { name: "Pontual" })).not.toBeChecked();
  });

  it("shows a busy button and sends only once while sending", async () => {
    const user = userEvent.setup();
    let release: (response: Response) => void = () => undefined;
    const fetchMock = stubNetwork(
      () => new Promise((resolve) => (release = resolve)),
    );
    renderPage();
    await fillValidForm(user);
    await user.click(
      screen.getByRole("button", { name: "Enviar solicitação" }),
    );
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Enviando…" })).toBeDisabled(),
    );
    const visible = screen
      .getAllByText("Enviando…")
      .filter(
        (node) =>
          !node.classList.contains("visually-hidden") &&
          !node.closest('[aria-hidden="true"]'),
      );
    expect(visible).toHaveLength(1);
    const busy = screen.getByRole("button", { name: "Enviando…" });
    expect(busy).toHaveAttribute("aria-busy", "true");
    expect(busy.querySelector(".btn-spinner")).not.toBeNull();
    const form = busy.closest("form");
    expect(form).toHaveAttribute("aria-busy", "true");
    fireEvent.submit(form!);
    fireEvent.submit(form!);
    expect(leadCalls(fetchMock)).toHaveLength(1);
    release(
      new Response(JSON.stringify({ ok: true, message: SUCCESS }), {
        status: 201,
      }),
    );
    expect(await screen.findByText(SUCCESS)).toBeInTheDocument();
    const idle = screen.getByRole("button", { name: "Enviar solicitação" });
    expect(idle).not.toHaveAttribute("aria-busy");
    expect(idle.querySelector(".btn-spinner")).toBeNull();
  }, 15_000);
});
