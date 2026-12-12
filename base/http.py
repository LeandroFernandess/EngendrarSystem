"""Request-body helpers for the write APIs (RNF-05, section 7.5).

The public APIs must reject bodies above 16 KiB **before** parsing, reject
wrong content types and tolerate streaming (chunked) uploads. Errors use the
standard JSON contract of section 7.5.
"""

import json
from collections.abc import Mapping, Sequence
from typing import Any, cast

from django.http import HttpRequest, HttpResponse

MAX_BODY_BYTES = 16 * 1024


def json_error(
    status: int, message: str, fields: Mapping[str, Sequence[object]] | None = None
) -> HttpResponse:
    """Build the standard error body ``{"error": ..., "fields": {...}}`` (section 7.5).

    Args:
        status: HTTP status code of the response.
        message: Human-readable error message in pt-BR.
        fields: Per-field error lists, when the error came from a form.

    Returns:
        The JSON response with the standard error contract.
    """
    payload: dict[str, Any] = {"error": message}
    if fields:
        payload["fields"] = fields
    return HttpResponse(
        json.dumps(payload, ensure_ascii=False),
        status=status,
        content_type="application/json; charset=utf-8",
    )


def json_created(message: str) -> HttpResponse:
    """Build the standard 201 success body of the write APIs."""
    return HttpResponse(
        json.dumps({"ok": True, "message": message}, ensure_ascii=False),
        status=201,
        content_type="application/json; charset=utf-8",
    )


def parse_json_body(request: HttpRequest) -> tuple[dict[str, Any] | None, HttpResponse | None]:
    """Read and parse a JSON request body within the 16 KiB budget.

    The declared Content-Length is checked *before* parsing, and the stream
    is capped while reading (chunked uploads have no declared length).

    Args:
        request: The incoming request.

    Returns:
        ``(data, None)`` on success, or ``(None, error_response)`` with
        ``415`` when Content-Type is not ``application/json``, ``413`` when
        the body exceeds 16 KiB, and ``400`` for invalid JSON or a
        non-object body.
    """
    content_type = request.headers.get("Content-Type", "")
    if content_type.split(";")[0].strip().lower() != "application/json":
        return None, json_error(415, "Content-Type deve ser application/json.")

    declared_length = request.headers.get("Content-Length")
    if declared_length is not None:
        try:
            declared = int(declared_length)
        except ValueError:
            return None, json_error(400, "Corpo da requisição inválido.")
        if declared > MAX_BODY_BYTES:
            return None, json_error(413, "Corpo da requisição muito grande.")

    raw = b""
    while True:
        chunk = request.read(1024)
        if not chunk:
            break
        raw += chunk
        if len(raw) > MAX_BODY_BYTES:
            return None, json_error(413, "Corpo da requisição muito grande.")

    if not raw:
        return {}, None

    try:
        data = json.loads(raw.decode("utf-8"))
    except UnicodeDecodeError, ValueError:
        return None, json_error(400, "JSON inválido.")
    if not isinstance(data, dict):
        return None, json_error(400, "Corpo da requisição inválido.")
    return cast(dict[str, Any], data), None
