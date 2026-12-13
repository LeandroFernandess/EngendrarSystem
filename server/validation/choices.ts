/**
 * Choices of the "Seja um cliente" form and the official services.
 *
 * Plain constants: the site has no database, the values only validate the
 * form and label the e-mail sent to the team. Codes and labels are the ones
 * of the Django `leads/choices.py` and `leads/catalog.py`.
 */

export type Choices = readonly (readonly [code: string, label: string])[];

export const UF: Choices = [
  ["AC", "Acre"],
  ["AL", "Alagoas"],
  ["AP", "Amapá"],
  ["AM", "Amazonas"],
  ["BA", "Bahia"],
  ["CE", "Ceará"],
  ["DF", "Distrito Federal"],
  ["ES", "Espírito Santo"],
  ["GO", "Goiás"],
  ["MA", "Maranhão"],
  ["MT", "Mato Grosso"],
  ["MS", "Mato Grosso do Sul"],
  ["MG", "Minas Gerais"],
  ["PA", "Pará"],
  ["PB", "Paraíba"],
  ["PR", "Paraná"],
  ["PE", "Pernambuco"],
  ["PI", "Piauí"],
  ["RJ", "Rio de Janeiro"],
  ["RN", "Rio Grande do Norte"],
  ["RS", "Rio Grande do Sul"],
  ["RO", "Rondônia"],
  ["RR", "Roraima"],
  ["SC", "Santa Catarina"],
  ["SP", "São Paulo"],
  ["SE", "Sergipe"],
  ["TO", "Tocantins"],
];

export const SEGMENT: Choices = [
  ["boilermaking", "Caldeiraria"],
  ["metalworking", "Metalúrgica"],
  ["machining", "Usinagem"],
  ["equipment_manufacturer", "Fabricante de equipamentos"],
  ["industrial_maintenance", "Manutenção industrial"],
  ["industry_other", "Indústria — outro ramo"],
  ["other", "Outro"],
];

export const DEMAND_TYPE: Choices = [
  ["one_off", "Pontual"],
  ["recurring", "Recorrente"],
];

export const DESIRED_DEADLINE: Choices = [
  ["urgent", "Até 15 dias"],
  ["days_30", "Até 30 dias"],
  ["days_60", "Até 60 dias"],
  ["days_90_plus", "90 dias ou mais"],
  ["undefined", "A definir"],
];

export const REFERRAL_SOURCE: Choices = [
  ["google", "Google"],
  ["linkedin", "LinkedIn"],
  ["instagram", "Instagram"],
  ["referral", "Indicação"],
  ["event", "Evento/feira"],
  ["portfolio", "Portfólio anterior"],
  ["other", "Outro"],
];

export interface Service {
  code: string;
  name: string;
  description: string;
}

/** The official services, in display order (`GET /api/services/`). */
export const SERVICES: readonly Service[] = [
  {
    code: "mechanical_design",
    name: "Desenvolvimento de projetos mecânicos, máquinas e dispositivos",
    description: "",
  },
  {
    code: "modeling_detailing",
    name: "Modelagem 3D e detalhamento técnico para fabricação",
    description: "",
  },
  {
    code: "components_assemblies",
    name: "Desenvolvimento de componentes e conjuntos mecânicos",
    description: "",
  },
  {
    code: "steel_structures",
    name: "Projetos e documentação de estruturas metálicas",
    description: "",
  },
  {
    code: "bom_documentation",
    name: "Elaboração de listas de materiais e documentação técnica",
    description: "",
  },
  {
    code: "technical_support",
    name: "Apoio técnico às equipes de engenharia e manutenção industrial",
    description: "",
  },
];

/** Returns the codes of a choice list. */
export function codesOf(choices: Choices): string[] {
  return choices.map(([code]) => code);
}

/** Returns the public label of a code. */
export function labelOf(choices: Choices, code: string): string {
  return choices.find(([value]) => value === code)?.[1] ?? code;
}

/** Returns the names of the given service codes, in the catalog order. */
export function serviceNames(codes: readonly string[]): string[] {
  const wanted = new Set(codes);
  return SERVICES.filter((service) => wanted.has(service.code)).map((service) => service.name);
}
