import { describe, expect, it } from "vitest";
import { validateContact } from "../validation/contact.js";
import {
  cleanChar,
  cleanChoice,
  cleanMultipleChoice,
  cleanRequiredBoolean,
} from "../validation/form.js";
import { validateLead } from "../validation/lead.js";
import { pyLen, pyStr, pyStrip, pyTruthy } from "../validation/python.js";
import {
  hasControlChars,
  normalizeCnpj,
  onlyDigits,
  validateCnpjAlphanumeric,
  validateContactEmail,
  validatePhoneDigits,
} from "../validation/validators.js";
import { VALID_CONTACT, VALID_LEAD } from "./helpers.js";

describe("field validators", () => {
  it("detects control characters", () => {
    expect(hasControlChars("a\x00b")).toBe(true);
    expect(hasControlChars("a\x1fb")).toBe(true);
    expect(hasControlChars("a\x7fb")).toBe(true);
    expect(hasControlChars("Engendrar Mecânica")).toBe(false);
  });

  it("reduces phone masks to digits", () => {
    expect(onlyDigits("(31) 9 1234-1234")).toBe("31912341234");
    expect(onlyDigits("31 91234-1234")).toBe("31912341234");
  });

  it("accepts 10 or 11 phone digits and rejects other lengths", () => {
    expect(validatePhoneDigits("31912341234").valid).toBe(true);
    expect(validatePhoneDigits("3123241234").valid).toBe(true);
    expect(validatePhoneDigits("319123412")).toEqual({
      valid: false,
      message: "Telefone inválido. Use o formato (31) 9 1234-1234.",
    });
    expect(validatePhoneDigits("319123412345").valid).toBe(false);
    expect(validatePhoneDigits("")).toEqual({ valid: false, message: "Telefone é obrigatório." });
  });

  it("validates e-mail format, length and disposable domains", () => {
    expect(validateContactEmail("contato@engendrar.com.br").valid).toBe(true);
    expect(validateContactEmail("sem-arroba").valid).toBe(false);
    expect(validateContactEmail("a@b").valid).toBe(false);
    expect(validateContactEmail(`${"a".repeat(250)}@b.com`).valid).toBe(false);
    expect(validateContactEmail("teste@mailinator.com")).toEqual({
      valid: false,
      message: "Por favor, use um provedor de e-mail válido.",
    });
    for (const domain of ["yopmail.com", "temp-mail.org", "sharklasers.com"]) {
      expect(validateContactEmail(`teste@${domain}`).valid).toBe(false);
    }
    expect(validateContactEmail("teste@teste.com").valid).toBe(false);
    expect(validateContactEmail("econtato.engendrar@gmail.com").valid).toBe(true);
  });
});

describe("alphanumeric CNPJ (IN RFB 2.229/2024)", () => {
  it("accepts the official alphanumeric and numeric CNPJs", () => {
    expect(validateCnpjAlphanumeric("12.ABC.345/01DE-35").valid).toBe(true);
    expect(validateCnpjAlphanumeric("70.166.313/0001-08").valid).toBe(true);
  });

  it("rejects a wrong check digit, repeated characters and a wrong length", () => {
    expect(validateCnpjAlphanumeric("11.222.333/0001-82").valid).toBe(false);
    expect(validateCnpjAlphanumeric("00000000000000").valid).toBe(false);
    expect(validateCnpjAlphanumeric("AAAAAAAAAAAA-01").valid).toBe(false);
    expect(validateCnpjAlphanumeric("1122233300018").valid).toBe(false);
    expect(validateCnpjAlphanumeric("").valid).toBe(false);
  });

  it("normalizes lowercase letters and rejects symbols and letter check digits", () => {
    expect(normalizeCnpj("12.abc.345/01de-35")).toBe("12ABC34501DE35");
    expect(validateCnpjAlphanumeric("12.abc.345/01de-35").valid).toBe(true);
    expect(validateCnpjAlphanumeric("11.222.333/00@1-81").valid).toBe(false);
    expect(validateCnpjAlphanumeric("11.222.333/0001-8A").valid).toBe(false);
  });
});

describe("Python semantics of the Django forms", () => {
  it("strips Python whitespace and counts code points", () => {
    expect(pyStrip("\x1c abc \x85")).toBe("abc");
    expect(pyStrip("﻿abc")).toBe("﻿abc");
    expect(pyLen("𝔸b")).toBe(2);
  });

  it("stringifies and tests JSON values like Python", () => {
    expect(pyStr(true)).toBe("True");
    expect(pyStr(5)).toBe("5");
    expect(pyStr(["a", 1, null])).toBe("['a', 1, None]");
    expect(pyStr({ k: "it's" })).toBe(`{'k': "it's"}`);
    expect(pyTruthy("x")).toBe(true);
    expect(pyTruthy("")).toBe(false);
    expect(pyTruthy(0)).toBe(false);
    expect(pyTruthy([])).toBe(false);
  });

  it("applies CharField, ChoiceField, MultipleChoiceField and BooleanField rules", () => {
    expect(cleanChar(undefined, { required: true })).toEqual(["Este campo é obrigatório."]);
    expect(cleanChar("   ", { required: true })).toEqual(["Este campo é obrigatório."]);
    expect(cleanChar("abcd", { required: true, maxLength: 3 })).toEqual([
      "Certifique-se de que o valor tenha no máximo 3 caracteres (ele possui 4).",
    ]);
    expect(cleanChar("a", { required: true, minLength: 2 })).toEqual([
      "Certifique-se de que o valor tenha no mínimo 2 caracteres (ele possui 1).",
    ]);
    expect(cleanChar("a\x00", { required: true })).toEqual([
      "Caracteres nulos não são permitidos.",
    ]);
    expect(cleanChoice(true, ["x"], true)).toEqual([
      "Faça uma escolha válida. True não é uma das escolhas disponíveis.",
    ]);
    expect(cleanChoice(null, ["x"], false)).toBe("");
    expect(cleanMultipleChoice("x", ["x"])).toEqual([["Informe uma lista de valores."]]);
    expect(cleanMultipleChoice(["q"], ["x"])).toEqual([
      ["Faça uma escolha válida. q não é uma das escolhas disponíveis."],
    ]);
    expect(cleanRequiredBoolean("false")).toEqual(["Este campo é obrigatório."]);
    expect(cleanRequiredBoolean(true)).toBe(true);
  });
});

describe("contact form", () => {
  it("cleans a valid contact", () => {
    expect(validateContact(VALID_CONTACT)).toEqual({
      ok: true,
      data: {
        company: "Metalúrgica São Paulo Ltda",
        phone: "31912341234",
        email: "contato@metalurgica.com.br",
        message: "Preciso de um projeto mecânico para linha de paletização.",
      },
    });
  });

  it("reports each invalid field", () => {
    const result = validateContact({
      company: "Metal\x00úrgica",
      phone: "(31) 9123-123",
      email: "fabricio@fabricio.com",
      message: "abc",
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.errors)).toEqual(["company", "phone", "email", "message"]);
    expect(result.errors.company).toEqual(["Caracteres nulos não são permitidos."]);
    expect(validateContact({ ...VALID_CONTACT, message: "x".repeat(501) }).ok).toBe(false);
  });
});

describe("lead form", () => {
  it("normalizes a valid lead", () => {
    const result = validateLead({
      ...VALID_LEAD,
      cnpj: "12.abc.345/01de-35",
      email: " A@Gmail.com ",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.cnpj).toBe("12ABC34501DE35");
    expect(result.data.email).toBe("a@gmail.com");
    expect(result.data.phone).toBe("31912341234");
  });

  it("applies the phone, city, segment and consent rules", () => {
    const errors = (payload: Record<string, unknown>) => {
      const result = validateLead({ ...VALID_LEAD, ...payload });
      return result.ok ? {} : result.errors;
    };
    expect(errors({ phone: "(31) 1234-12345" }).phone).toEqual([
      "Telefone celular inválido (o 3º dígito deve ser 9).",
    ]);
    expect(errors({ phone: "(01) 9 1234-1234" }).phone).toEqual(["DDD inválido."]);
    expect(errors({ city: "Belo Horizonte 2" }).city).toEqual(["Informe uma cidade válida."]);
    expect(errors({ segment: "other" }).segment_other).toEqual(["Descreva o segmento da empresa."]);
    expect(errors({ contact_name: "12" }).contact_name).toEqual(["Informe o nome do responsável."]);
    expect(errors({ state: "XX" }).state).toEqual([
      "Faça uma escolha válida. XX não é uma das escolhas disponíveis.",
    ]);
    expect(errors({ description: "curta" }).description).toEqual([
      "Certifique-se de que o valor tenha no mínimo 20 caracteres (ele possui 5).",
    ]);
    expect(errors({ privacy_consent: false }).privacy_consent).toEqual([
      "Este campo é obrigatório.",
      "É necessário concordar com a Política de Privacidade.",
    ]);
    expect(errors({ referral_source: "" })).toEqual({});
  });
});
