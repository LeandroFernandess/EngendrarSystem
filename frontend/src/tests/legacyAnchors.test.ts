import { describe, expect, it } from "vitest";
import { LEGACY_HASH_ROUTES, routeFromLegacyHash } from "../lib/legacyAnchors";

describe("routeFromLegacyHash (RF-01)", () => {
  it("maps every legacy portfolio anchor to the equivalent route", () => {
    expect(routeFromLegacyHash("#contact")).toBe("/seja-cliente");
    expect(routeFromLegacyHash("#contato")).toBe("/seja-cliente");
    expect(routeFromLegacyHash("#projects")).toBe("/projetos");
    expect(routeFromLegacyHash("#projetos")).toBe("/projetos");
    expect(routeFromLegacyHash("#about")).toBe("/");
    expect(routeFromLegacyHash("#sobre")).toBe("/");
    expect(routeFromLegacyHash("#services")).toBe("/");
    expect(routeFromLegacyHash("#servicos")).toBe("/");
  });

  it("covers exactly the anchors required by the PRD", () => {
    expect(Object.keys(LEGACY_HASH_ROUTES).sort()).toEqual(
      [
        "#about",
        "#contact",
        "#contato",
        "#projetos",
        "#projects",
        "#servicos",
        "#services",
        "#sobre",
      ].sort(),
    );
  });

  it("returns null for hashes that are not legacy anchors", () => {
    expect(routeFromLegacyHash("#outra-coisa")).toBeNull();
    expect(routeFromLegacyHash("")).toBeNull();
  });
});
