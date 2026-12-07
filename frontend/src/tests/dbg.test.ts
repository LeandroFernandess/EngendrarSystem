import { describe, expect, it, vi } from "vitest";
import { postJson } from "../lib/api";

describe("dbg", () => {
  it("call order", async () => {
    Object.defineProperty(document, "cookie", { writable: true, value: "csrftoken=tok" });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    const r = await postJson("/api/contact/", { a: 1 });
    fetchMock.mock.calls.forEach((c, i) => console.log("CALL" + i, c[0], JSON.stringify((c[1] as RequestInit)?.headers)));
    console.log("RESULT:", JSON.stringify(r));
    expect(true).toBe(true);
    vi.unstubAllGlobals();
  });
});
