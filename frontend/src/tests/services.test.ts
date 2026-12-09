import { afterEach, describe, expect, it, vi } from "vitest";
import { loadServices, SERVICES_FALLBACK } from "../lib/services";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("loadServices (RF-02)", () => {
  it("returns the API list on success", async () => {
    const api = [{ code: "x", name: "Serviço X", description: "d" }];
    const fetchFn = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify(api), { status: 200 }));
    await expect(loadServices(fetchFn)).resolves.toEqual(api);
    expect(fetchFn).toHaveBeenCalledWith("/api/services/");
  });

  it("returns the embedded fallback when the request fails", async () => {
    const fetchFn = vi.fn().mockRejectedValue(new Error("network down"));
    await expect(loadServices(fetchFn)).resolves.toEqual(SERVICES_FALLBACK);
  });

  it("returns the fallback on a non-OK status", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValue(new Response("{}", { status: 500 }));
    await expect(loadServices(fetchFn)).resolves.toEqual(SERVICES_FALLBACK);
  });

  it("returns the fallback when the body is not a non-empty array", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify([]), { status: 200 }));
    await expect(loadServices(fetchFn)).resolves.toEqual(SERVICES_FALLBACK);
  });

  it("has exactly the six official services as fallback", () => {
    expect(SERVICES_FALLBACK.map((s) => s.code)).toEqual([
      "mechanical_design",
      "modeling_detailing",
      "components_assemblies",
      "steel_structures",
      "bom_documentation",
      "technical_support",
    ]);
  });
});
