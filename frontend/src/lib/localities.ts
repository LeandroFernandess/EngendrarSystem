/**
 * States and municipalities for the lead form, from the same-origin proxy of
 * the IBGE Localidades API (server: server/localities.ts). Results are cached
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

/**
 * Loads the 27 states for the UF field once per page; resolves to the static
 * list when the server proxy is unavailable.
 */
export function loadStates(): Promise<StateOption[]> {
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

/**
 * Loads the city names of a UF; resolves to [] when unavailable (free-text
 * city).
 */
export function loadCities(uf: string): Promise<string[]> {
  if (!uf) return Promise.resolve([]);
  let pending = citiesCache.get(uf);
  if (!pending) {
    pending = Promise.resolve()
      .then(() =>
        fetch(`/api/localidades/ufs/${encodeURIComponent(uf)}/municipios/`),
      )
      .then((response) =>
        response.ok ? response.json() : Promise.reject(response.status),
      )
      .then((data: unknown) =>
        Array.isArray(data)
          ? data.filter((item): item is string => typeof item === "string")
          : [],
      )
      .catch(() => {
        citiesCache.delete(uf);
        return [];
      });
    citiesCache.set(uf, pending);
  }
  return pending;
}

/** Forgets the cached lists between tests (test helper). */
export function resetLocalitiesCache(): void {
  statesPromise = null;
  citiesCache.clear();
}

/** Builds an accent- and case-insensitive key ("São João" → "sao joao"). */
export function foldText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

/**
 * Filters the cities: prefix matches first, then word/substring matches;
 * capped.
 */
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
