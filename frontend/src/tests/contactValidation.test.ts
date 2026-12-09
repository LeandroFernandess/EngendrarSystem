import { describe, expect, it } from "vitest";
import {
  COMPANY_MAX,
  MESSAGE_MAX,
  maskPhone,
  onlyDigits,
  validateContact,
} from "../lib/contactValidation";

const VALID = {
  company: "Metalúrgica São Paulo",
  phone: "(31) 9 1234-1234",
  email: "contato@metalurgica.com.br",
  message: "Preciso de um projeto mecânico para paletização.",
};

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

describe("validateContact (RF-08) — mirrors contacts/forms.py", () => {
  it("accepts a valid payload", () => {
    expect(validateContact(VALID)).toEqual({});
  });

  it("requires company between 2 and 120 chars without control chars", () => {
    expect(validateContact({ ...VALID, company: "" }).company).toBeDefined();
    expect(validateContact({ ...VALID, company: "X" }).company).toBeDefined();
    expect(
      validateContact({ ...VALID, company: "a".repeat(COMPANY_MAX) }).company,
    ).toBeUndefined();
    expect(
      validateContact({ ...VALID, company: "Metal\x00úrgica" }).company,
    ).toBeDefined();
  });

  it("requires 10 or 11 digits", () => {
    expect(
      validateContact({ ...VALID, phone: "(31) 9123-123" }).phone,
    ).toBeDefined();
    expect(validateContact({ ...VALID, phone: "" }).phone).toBe(
      "Telefone é obrigatório.",
    );
  });

  it("rejects disposable domains and {local}.com", () => {
    expect(
      validateContact({ ...VALID, email: "teste@mailinator.com" }).email,
    ).toBeDefined();
    expect(validateContact({ ...VALID, email: "a@b" }).email).toBeDefined();
    expect(
      validateContact({
        ...VALID,
        email: "engendrarsolucoesmecanicas@gmail.com",
      }).email,
    ).toBeUndefined();
  });

  it("requires message between 5 and 500 chars", () => {
    expect(validateContact({ ...VALID, message: "abc" }).message).toBeDefined();
    expect(
      validateContact({ ...VALID, message: "x".repeat(MESSAGE_MAX) }).message,
    ).toBeUndefined();
    expect(
      validateContact({ ...VALID, message: "x".repeat(MESSAGE_MAX + 1) })
        .message,
    ).toBeDefined();
  });
});
