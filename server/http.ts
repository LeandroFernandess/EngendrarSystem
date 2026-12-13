/**
 * Request-body and response helpers for the JSON APIs.
 *
 * The write APIs reject a wrong content type (415) before reading, a body
 * above 16 KiB (413) both from the declared length and while streaming
 * (chunked uploads have no declared length), invalid JSON or UTF-8 (400) and
 * a body that is not a JSON object (400). Errors follow the contract
 * `{"error": ..., "fields": {...}}`.
 */
import type { Request, Response } from "express";

export const MAX_BODY_BYTES = 16 * 1024;
const JSON_UTF8 = "application/json; charset=utf-8";
const JSON_PLAIN = "application/json";
export const NEVER_CACHE = "max-age=0, no-cache, no-store, must-revalidate, private";

export type JsonObject = Record<string, unknown>;

/**
 * Sends a JSON body with an explicit content type.
 *
 * The Django views used two: `application/json` (JsonResponse) and
 * `application/json; charset=utf-8` (the error and created helpers).
 */
export function sendJson(
  res: Response,
  status: number,
  body: unknown,
  { charset = false }: { charset?: boolean } = {},
): void {
  res.status(status);
  res.setHeader("Content-Type", charset ? JSON_UTF8 : JSON_PLAIN);
  res.send(Buffer.from(JSON.stringify(body), "utf8"));
}

/** Sends the standard error body `{"error": ..., "fields": {...}}`. */
export function jsonError(
  res: Response,
  status: number,
  message: string,
  fields?: Record<string, string[]>,
): void {
  const payload: JsonObject = { error: message };
  if (fields && Object.keys(fields).length > 0) payload.fields = fields;
  sendJson(res, status, payload, { charset: true });
}

/** Sends the standard 201 success body of the write APIs. */
export function jsonCreated(res: Response, message: string): void {
  sendJson(res, 201, { ok: true, message }, { charset: true });
}

/** Answers 405 with an empty body and the `Allow` header, like Django. */
export function methodNotAllowed(res: Response, allowed: readonly string[]): void {
  res.status(405).set("Allow", allowed.join(", ")).type("text/html; charset=utf-8").send("");
}

export type ParseResult = { data: JsonObject; error: null } | { data: null; error: ParseFailure };

export interface ParseFailure {
  status: 400 | 413 | 415;
  message: string;
}

const failure = (status: ParseFailure["status"], message: string): ParseResult => ({
  data: null,
  error: { status, message },
});

/** Bytes drained after the limit before the connection is left to close. */
const MAX_DRAIN_BYTES = 1024 * 1024;

/**
 * Reads the raw body from the stream, keeping at most 16 KiB.
 *
 * Past the limit the rest of the body is drained and discarded (up to 1 MiB)
 * so the client can read the 413 instead of a reset connection.
 */
function readCapped(req: Request): Promise<Buffer | null> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    let done = false;
    const finish = (value: Buffer | null) => {
      if (done) return;
      done = true;
      req.off("data", onData);
      req.off("end", onEnd);
      req.off("error", onError);
      resolve(value);
    };
    const onData = (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES + MAX_DRAIN_BYTES) finish(null);
      else if (size <= MAX_BODY_BYTES) chunks.push(chunk);
    };
    const onEnd = () => finish(size > MAX_BODY_BYTES ? null : Buffer.concat(chunks));
    const onError = (error: Error) => {
      if (!done) {
        done = true;
        reject(error);
      }
    };
    req.on("data", onData);
    req.on("end", onEnd);
    req.on("error", onError);
  });
}

/**
 * Reads and parses a JSON request body within the 16 KiB budget.
 *
 * @returns The object, or the failure to answer: 415 for a content type other
 *   than `application/json`, 413 above 16 KiB and 400 for a bad length,
 *   invalid UTF-8, invalid JSON or a body that is not an object. An empty
 *   body is an empty object.
 */
export async function parseJsonBody(req: Request): Promise<ParseResult> {
  const contentType = (req.headers["content-type"] ?? "").split(";")[0]?.trim().toLowerCase();
  if (contentType !== "application/json") {
    return failure(415, "Content-Type deve ser application/json.");
  }
  const declared = req.headers["content-length"];
  if (declared !== undefined) {
    if (!/^\d+$/.test(declared.trim())) return failure(400, "Corpo da requisição inválido.");
    if (Number(declared) > MAX_BODY_BYTES) {
      return failure(413, "Corpo da requisição muito grande.");
    }
  }
  const raw = await readCapped(req);
  if (raw === null) return failure(413, "Corpo da requisição muito grande.");
  if (raw.length === 0) return { data: {}, error: null };

  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(raw);
  } catch {
    return failure(400, "JSON inválido.");
  }
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return failure(400, "JSON inválido.");
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return failure(400, "Corpo da requisição inválido.");
  }
  return { data: data as JsonObject, error: null };
}
