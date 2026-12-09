/**
 * API client for the SPA forms (section 7.5, RF-08, RNF-05).
 *
 * CSRF: the SPA calls `GET /api/csrf/` once (204 + `csrftoken` cookie) and
 * sends the token in `X-CSRFToken` — the documented Django AJAX pattern.
 */

export interface ApiError {
  status: number;
  message: string;
  /** Per-field error lists from the standard error contract. */
  fields: Record<string, string[]> | null;
}

let csrfToken: string | null = null;

/** Reads a cookie from `document.cookie`; returns null when it is not set. */
function readCookie(name: string): string | null {
  const match = document.cookie
    .split("; ")
    .find((entry) => entry.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}

/** Returns the cached CSRF token, fetching it once if needed. */
export async function ensureCsrfToken(): Promise<string> {
  if (csrfToken) return csrfToken;
  const response = await fetch("/api/csrf/", { credentials: "same-origin" });
  if (!response.ok) {
    throw new Error("Não foi possível iniciar o envio. Recarregue a página.");
  }
  const token = readCookie("csrftoken");
  if (!token) {
    throw new Error("Não foi possível iniciar o envio. Recarregue a página.");
  }
  csrfToken = token;
  return token;
}

/**
 * Clears the cached CSRF token (test hook: the module caches it per page load).
 */
export function resetCsrfToken(): void {
  csrfToken = null;
}

/**
 * Posts JSON with the CSRF header. Returns the parsed body and an ApiError
 * with the standard contract `{error, fields}` when the response is not ok.
 */
export async function postJson<T = { ok: true; message: string }>(
  path: string,
  payload: unknown,
): Promise<{ ok: true; data: T } | { ok: false; error: ApiError }> {
  const token = await ensureCsrfToken();
  const response = await fetch(path, {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      "X-CSRFToken": token,
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
  });

  let data: {
    error?: string;
    fields?: Record<string, string[]>;
    message?: string;
  } = {};
  try {
    data = (await response.json()) as typeof data;
  } catch {
    // Non-JSON error body (e.g. 500 page): keep a generic message.
  }

  if (response.ok) {
    return { ok: true, data: data as T };
  }
  const messages: Record<number, string> = {
    403: "Sessão de envio expirada. Recarregue a página e tente de novo.",
    413: "Conteúdo maior que o permitido (16 KiB).",
    415: "Formato de envio inválido. Recarregue a página.",
    429: "Muitas tentativas. Tente novamente mais tarde.",
    500: "Erro interno. Tente novamente mais tarde.",
  };
  return {
    ok: false,
    error: {
      status: response.status,
      message:
        data.error ??
        messages[response.status] ??
        "Erro de conexão. Tente novamente.",
      fields: data.fields ?? null,
    },
  };
}
