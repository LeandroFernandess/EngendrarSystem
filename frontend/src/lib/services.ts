/**
 * Official services (PRD table 1.2) loaded from GET /api/services/.
 * When the API is unavailable, the static embedded fallback keeps the
 * section complete and silent (RF-02).
 */
export interface ServiceItem {
  code: string;
  name: string;
  description: string;
}

export const SERVICES_FALLBACK: ServiceItem[] = [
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

/** Options of the lead form: the same codes and labels shown on the home. */
export const SERVICE_OPTIONS: Array<[string, string]> = SERVICES_FALLBACK.map(
  ({ code, name }) => [code, name],
);

/**
 * Loads the official services from the API, or the embedded fallback on any
 * failure (the home page never shows an error).
 *
 * @param fetchFn - Injected in tests.
 */
export async function loadServices(
  fetchFn: (input: string) => Promise<Response> = fetch,
): Promise<ServiceItem[]> {
  try {
    const response = await fetchFn("/api/services/");
    if (!response.ok) return SERVICES_FALLBACK;
    const data: unknown = await response.json();
    if (!Array.isArray(data) || data.length === 0) return SERVICES_FALLBACK;
    const items = data
      .filter(
        (item): item is ServiceItem =>
          typeof (item as ServiceItem).code === "string" &&
          typeof (item as ServiceItem).name === "string",
      )
      .map((item) => ({
        code: item.code,
        name: item.name,
        description:
          typeof item.description === "string" ? item.description : "",
      }));
    return items.length > 0 ? items : SERVICES_FALLBACK;
  } catch {
    return SERVICES_FALLBACK;
  }
}
