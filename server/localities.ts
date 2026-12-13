/**
 * Brazilian states and municipalities for the lead form (IBGE Localidades API).
 *
 * The browser never calls IBGE directly: the SPA asks this server (same
 * origin, so the CSP keeps `connect-src 'self'` and the visitor's IP is not
 * shared with a third party). Answers are cached for seven days, and the form
 * keeps working when IBGE is down: states fall back to the static list and
 * the city stays a free-text field (its server validation does not depend on
 * this module). The IBGE API ends at district level: no neighborhood, street
 * or postal code (ADR 0007).
 */
import { UF } from "./validation/choices.js";

export const IBGE_BASE = "https://servicodados.ibge.gov.br/api/v1/localidades";
const TIMEOUT_MS = 6000;
const CACHE_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const STATE_CODES = new Set(UF.map(([code]) => code));

/** IBGE could not be reached or answered something unusable. */
export class LocalitiesUnavailableError extends Error {
  override name = "LocalitiesUnavailableError";
}

/** The state code is not one of the 27 UFs. */
export class UnknownStateError extends Error {
  override name = "UnknownStateError";
}

export type FetchFn = (url: string, init: RequestInit) => Promise<Response>;

export interface State {
  sigla: string;
  nome: string;
}

/** IBGE client with a per-process cache. */
export class Localities {
  private readonly cache = new Map<string, { value: unknown; expiresAt: number }>();

  constructor(
    private readonly fetchFn: FetchFn = fetch,
    private readonly now: () => number = () => Date.now(),
    private readonly logger: { warn(message: string): void } = console,
  ) {}

  /** Reads a cached value that has not expired. */
  private cached<T>(key: string): T | undefined {
    const entry = this.cache.get(key);
    if (!entry || entry.expiresAt <= this.now()) return undefined;
    return entry.value as T;
  }

  /** Stores a value for seven days. */
  private store(key: string, value: unknown): void {
    this.cache.set(key, { value, expiresAt: this.now() + CACHE_MS });
  }

  /** Fetches and decodes a JSON body from IBGE (at most 2 MiB). */
  private async fetchJson(url: string): Promise<unknown> {
    let body: ArrayBuffer;
    try {
      const response = await this.fetchFn(url, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) throw new LocalitiesUnavailableError(`status ${response.status}`);
      body = await response.arrayBuffer();
    } catch (error) {
      if (error instanceof LocalitiesUnavailableError) throw error;
      throw new LocalitiesUnavailableError("network");
    }
    if (body.byteLength > MAX_RESPONSE_BYTES) throw new LocalitiesUnavailableError("too large");
    try {
      return JSON.parse(new TextDecoder().decode(body));
    } catch {
      throw new LocalitiesUnavailableError("invalid JSON");
    }
  }

  /** Lists the 27 states, ordered by name: IBGE first, the static list as fallback. */
  async states(): Promise<State[]> {
    const cached = this.cached<State[]>("states");
    if (cached) return cached;
    let data: unknown = null;
    try {
      data = await this.fetchJson(`${IBGE_BASE}/estados?orderBy=nome`);
    } catch {
      data = null;
    }
    const states = objects(data).flatMap((item) =>
      typeof item.sigla === "string" &&
      STATE_CODES.has(item.sigla) &&
      typeof item.nome === "string" &&
      item.nome
        ? [{ sigla: item.sigla, nome: item.nome }]
        : [],
    );
    if (states.length !== STATE_CODES.size) {
      this.logger.warn("IBGE states unavailable; using the static list");
      return [...UF]
        .sort((a, b) => (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0))
        .map(([sigla, nome]) => ({ sigla, nome }));
    }
    this.store("states", states);
    return states;
  }

  /**
   * Lists the municipality names of a state, ordered by name.
   *
   * @throws UnknownStateError - The code is not a UF (never reaches IBGE).
   * @throws LocalitiesUnavailableError - IBGE failed; the API answers 503.
   */
  async municipalities(state: string): Promise<string[]> {
    const code = state.toUpperCase();
    if (!STATE_CODES.has(code)) throw new UnknownStateError(code);
    const key = `municipalities:${code}`;
    const cached = this.cached<string[]>(key);
    if (cached) return cached;
    const data = await this.fetchJson(`${IBGE_BASE}/estados/${code}/municipios?orderBy=nome`);
    const names = [
      ...new Set(
        objects(data).flatMap((item) =>
          typeof item.nome === "string" && item.nome ? [item.nome] : [],
        ),
      ),
    ];
    if (names.length === 0) throw new LocalitiesUnavailableError("empty list");
    this.store(key, names);
    return names;
  }
}

/** Keeps the JSON objects of a decoded list. */
function objects(data: unknown): Record<string, unknown>[] {
  if (!Array.isArray(data)) return [];
  return data.filter(
    (item): item is Record<string, unknown> =>
      typeof item === "object" && item !== null && !Array.isArray(item),
  );
}
