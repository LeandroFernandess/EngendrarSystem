import { afterEach, describe, expect, it, vi } from "vitest";
import { postJson, resetCsrfToken } from "../lib/api";

/** Sets the csrftoken cookie the API client reads. */
function setCsrfCookie() {
  Object.defineProperty(document, "cookie", {
    writable: true,
    value: "csrftoken=abc123; other=x",
  });
}

afterEach(() => {
  resetCsrfToken();
  vi.restoreAllMocks();
  Object.defineProperty(document, "cookie", { writable: true, value: "" });
});

describe("lib/api (RF-08, section 7.5)", () => {
  it("fetches the CSRF token once and sends it in X-CSRFToken", async () => {
    setCsrfCookie();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true, message: "criado" }), {
          status: 201,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true, message: "criado 2" }), {
          status: 201,
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const first = await postJson("/api/contact/", { company: "X" });
    expect(first).toEqual({ ok: true, data: { ok: true, message: "criado" } });
    expect(fetchMock).toHaveBeenNthCalledWith(1, "/api/csrf/", {
      credentials: "same-origin",
    });
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "/api/contact/",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          "Content-Type": "application/json",
          "X-CSRFToken": "abc123",
        }),
      }),
    );

    const second = await postJson("/api/contact/", { company: "Y" });
    expect(second).toEqual({
      ok: true,
      data: { ok: true, message: "criado 2" },
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("surfaces field errors from the standard contract", async () => {
    setCsrfCookie();
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(new Response(null, { status: 204 }))
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              error: "Verifique os campos do formulário.",
              fields: {
                phone: ["Telefone inválido. Use o formato (31) 9 1234-1234."],
              },
            }),
            { status: 400 },
          ),
        ),
    );
    const result = await postJson("/api/contact/", { phone: "1" });
    if (result.ok) throw new Error("expected error");
    expect(result.error.status).toBe(400);
    expect(result.error.fields?.phone).toEqual([
      "Telefone inválido. Use o formato (31) 9 1234-1234.",
    ]);
  });

  it("maps rate limiting and CSRF failures to human messages", async () => {
    setCsrfCookie();
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(new Response(null, { status: 204 }))
        .mockResolvedValueOnce(new Response("{}", { status: 429 })),
    );
    const result = await postJson("/api/contact/", {});
    if (result.ok) throw new Error("expected error");
    expect(result.error.message).toContain("Muitas tentativas");

    resetCsrfToken();
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(new Response(null, { status: 204 }))
        .mockResolvedValueOnce(new Response("{}", { status: 403 })),
    );
    const csrf = await postJson("/api/contact/", {});
    if (csrf.ok) throw new Error("expected error");
    expect(csrf.error.message).toContain("Recarregue a página");
  });
});
