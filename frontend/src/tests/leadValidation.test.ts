import { describe, expect, it } from "vitest";
import {
  DESCRIPTION_MAX,
  DESCRIPTION_MIN,
  validateLead,
  type LeadValues,
} from "../lib/leadValidation";

const VALID: LeadValues = {
  cnpj: "11.222.333/0001-81",
  legal_name: "Metalúrgica São Paulo Ltda",
  trade_name: "MetalSP",
  contact_name: "Ana Ferreira",
  job_title: "Gerente de compras",
  email: "compras@metalurgica.com.br",
  phone: "(31) 9 1234-1234",
  city: "Contagem",
  state: "MG",
  segment: "metalworking",
  segment_other: "",
  services: ["mechanical_design"],
  demand_type: "recurring",
  desired_deadline: "days_30",
  description:
    "Precisamos de apoio em projetos mecânicos para a linha de montagem com recorrência mensal.",
  referral_source: "google",
  privacy_consent: true,
};

describe("leadValidation — mirrors server/validation/lead.ts", () => {
  it("accepts a valid lead", () => {
    expect(validateLead(VALID)).toEqual({});
  });

  it("rejects invalid CNPJ", () => {
    expect(
      validateLead({ ...VALID, cnpj: "11.222.333/0001-82" }).cnpj,
    ).toBeDefined();
    expect(
      validateLead({ ...VALID, cnpj: "00000000000000" }).cnpj,
    ).toBeDefined();
    expect(
      validateLead({ ...VALID, cnpj: "12.ABC.345/01DE-35" }).cnpj,
    ).toBeUndefined();
  });

  it("requires segment_other when segment = other", () => {
    const errors = validateLead({ ...VALID, segment: "other" });
    expect(errors.segment_other).toBe("Descreva o segmento da empresa.");
    expect(
      validateLead({ ...VALID, segment: "other", segment_other: "Alumínio" })
        .segment_other,
    ).toBeUndefined();
  });

  it("requires at least one service", () => {
    expect(validateLead({ ...VALID, services: [] }).services).toBeDefined();
  });

  it("requires consent", () => {
    expect(
      validateLead({ ...VALID, privacy_consent: false }).privacy_consent,
    ).toBe("É necessário concordar com a Política de Privacidade.");
  });

  it("applies the phone DDD and mobile rules", () => {
    expect(
      validateLead({ ...VALID, phone: "(31) 1234-12345" }).phone,
    ).toBeDefined();
    expect(validateLead({ ...VALID, phone: "(01) 9 1234-1234" }).phone).toBe(
      "DDD inválido.",
    );
  });

  it("validates description bounds", () => {
    expect(
      validateLead({ ...VALID, description: "curta" }).description,
    ).toBeDefined();
    expect(
      validateLead({ ...VALID, description: "x".repeat(DESCRIPTION_MAX) })
        .description,
    ).toBeUndefined();
    expect(
      validateLead({
        ...VALID,
        description: "x".repeat(DESCRIPTION_MIN - 1),
      }).description,
    ).toBeDefined();
  });
});
