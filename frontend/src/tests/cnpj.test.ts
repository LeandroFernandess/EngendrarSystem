import { describe, expect, it } from "vitest";
import { isValidCnpj, maskCnpj, normalizeCnpj } from "../lib/cnpj";

describe("cnpj (RF-10) — mirrors base.validators", () => {
  it("accepts the PRD fixtures", () => {
    expect(isValidCnpj("12.ABC.345/01DE-35")).toBe(true);
    expect(isValidCnpj("70.166.313/0001-08")).toBe(true);
  });

  it("normalizes lowercase and mask characters", () => {
    expect(normalizeCnpj("12.abc.345/01de-35")).toBe("12ABC34501DE35");
  });

  it("rejects wrong check digits", () => {
    expect(isValidCnpj("11.222.333/0001-82")).toBe(false);
  });

  it("rejects all-same-character strings", () => {
    expect(isValidCnpj("00000000000000")).toBe(false);
    expect(isValidCnpj("AAAAAAAAAAAA01")).toBe(false);
  });

  it("rejects invalid lengths and characters", () => {
    expect(isValidCnpj("1122233300018")).toBe(false);
    expect(isValidCnpj("11.222.333/00@1-81")).toBe(false);
    expect(isValidCnpj("11.222.333/0001-8A")).toBe(false);
  });

  it("applies the progressive AA.AAA.AAA/AAAA-DV mask", () => {
    expect(maskCnpj("")).toBe("");
    expect(maskCnpj("11")).toBe("11.");
    expect(maskCnpj("112")).toBe("11.2");
    expect(maskCnpj("11222333000181")).toBe("11.222.333/0001-81");
    expect(maskCnpj("12ABC34501DE35")).toBe("12.ABC.345/01DE-35");
  });
});
