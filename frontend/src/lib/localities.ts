/**
 * States and municipalities for the lead form, from the same-origin proxy of
 * the IBGE Localidades API (server: leads/localities.py). Results are cached
 * in memory for the session; failures fall back to the static UF list and
 * to a free-text city.
 */

export interface StateOption {
  sigla: string;
  nome: string;
}

/** Static fallback (same list as the server allow-list), ordered by name. */
export const STATES_FALLBACK: StateOption[] = [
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
].map(([sigla, nome]) => ({ sigla, nome }));

let statesPromise: Promise<StateOption[]> | null = null;
const citiesCache = new Map<string, Promise<string[]>>();

export function loadStates(): Promise<StateOption[]> {
  // Promise.resolve().then: a fetch that throws synchronously still falls back.
  statesPromise ??= Promise.resolve()
    .then(() => fetch("/api/localidades/ufs/"))
    .then((response) =>
      response.ok ? response.json() : Promise.reject(response.status),
    )
    .then((data: unknown) =>
      Array.isArray(data) && data.length === 27
        ? (data as StateOption[])
        : STATES_FALLBACK,
    )
    .catch(() => STATES_FALLBACK);
  return statesPromise;
}

/** City names of a UF; resolves to [] when unavailable (free-text city). */
export function loadCities(uf: string): Promise<string[]> {
  if (!uf) return Promise.resolve([]);
  let pending = citiesCache.get(uf);
  if (!pending) {
    pending = Promise.resolve()
      .then(() => fetch(`/api/localidades/ufs/${encodeURIComponent(uf)}/municipios/`))
      .then((response) =>
        response.ok ? response.json() : Promise.reject(response.status),
      )
      .then((data: unknown) =>
        Array.isArray(data)
          ? data.filter((item): item is string => typeof item === "string")
          : [],
      )
      .catch(() => {
        citiesCache.delete(uf); // allow a retry later
        return [];
      });
    citiesCache.set(uf, pending);
  }
  return pending;
}

/** Test helper: forget cached lists between tests. */
export function resetLocalitiesCache(): void {
  statesPromise = null;
  citiesCache.clear();
}

/** Accent- and case-insensitive key ("São João" → "sao joao"). */
export function foldText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

/** Prefix matches first, then word/substring matches; capped. */
export function filterCities(
  cities: string[],
  query: string,
  limit = 50,
): string[] {
  const q = foldText(query);
  if (!q) return cities.slice(0, limit);
  const prefix: string[] = [];
  const rest: string[] = [];
  for (const city of cities) {
    const key = foldText(city);
    if (key.startsWith(q)) prefix.push(city);
    else if (key.includes(q)) rest.push(city);
    if (prefix.length >= limit) break;
  }
  return [...prefix, ...rest].slice(0, limit);
}
