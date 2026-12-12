import { describe, expect, it } from "vitest";
import {
  maskPhone,
  onlyDigits,
  validateContactEmail,
} from "../lib/contactValidation";

describe("maskPhone (RF-08)", () => {
  it.each([
    ["", ""],
    ["31", "(31"],
    ["319", "(31) 9"],
    ["319123", "(31) 9123"],
    ["3191234", "(31) 9123-4"],
    ["31912341234", "(31) 9 1234-1234"],
    ["3123241234", "(31) 2324-1234"],
  ])("masks %s -> %s", (input, expected) => {
    expect(maskPhone(input)).toBe(expected);
  });

  it("ignores non-digits", () => {
    expect(onlyDigits("(31) 9 1234-1234")).toBe("31912341234");
  });
});

describe("validateContactEmail (RF-08) — mirrors contacts/forms.py", () => {
  it("rejects an invalid address", () => {
    expect(validateContactEmail("a@b")).toEqual([false, "E-mail inválido."]);
    expect(validateContactEmail("")).toEqual([false, "E-mail inválido."]);
  });

  it("rejects disposable domains and {local}.com", () => {
    expect(validateContactEmail("teste@mailinator.com")[0]).toBe(false);
    expect(validateContactEmail("contato@contato.com")[0]).toBe(false);
  });

  it("accepts a corporate address", () => {
    expect(validateContactEmail("contato@metalurgica.com.br")).toEqual([
      true,
      "",
    ]);
  });
});
