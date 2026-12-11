"""Brazilian states and municipalities for the lead form (IBGE Localidades API).

The browser never calls IBGE directly: the SPA asks this server (same
origin, so the CSP keeps ``connect-src 'self'`` and the visitor's IP is not
shared with a third party). Responses are cached for days — the territorial
division changes rarely — and the form keeps working when IBGE is down:
states fall back to the static list below and the city stays a free-text
field (the server validation of ``city`` does not depend on this module).

Limit of the source: the IBGE Localidades API ends at district and subdistrict
(an administrative division that exists only in some municipalities). It has
no neighborhood, street or postal code, so the lead form asks only for state
and city (DP-21, option (a)). See ``docs/adr/0007-nivel-de-endereco.md``.
"""

import json
import logging
import urllib.error
import urllib.request
from typing import cast

from django.core.cache import cache

logger = logging.getLogger("leads.localities")

IBGE_BASE = "https://servicodados.ibge.gov.br/api/v1/localidades"
TIMEOUT_SECONDS = 6
CACHE_SECONDS = 7 * 24 * 60 * 60
MAX_RESPONSE_BYTES = 2 * 1024 * 1024

# Static fallback (and allow-list): the 27 federative units, by name.
STATES: tuple[tuple[str, str], ...] = (
    ("AC", "Acre"),
    ("AL", "Alagoas"),
    ("AP", "Amapá"),
    ("AM", "Amazonas"),
    ("BA", "Bahia"),
    ("CE", "Ceará"),
    ("DF", "Distrito Federal"),
    ("ES", "Espírito Santo"),
    ("GO", "Goiás"),
    ("MA", "Maranhão"),
    ("MT", "Mato Grosso"),
    ("MS", "Mato Grosso do Sul"),
    ("MG", "Minas Gerais"),
    ("PA", "Pará"),
    ("PB", "Paraíba"),
    ("PR", "Paraná"),
    ("PE", "Pernambuco"),
    ("PI", "Piauí"),
    ("RJ", "Rio de Janeiro"),
    ("RN", "Rio Grande do Norte"),
    ("RS", "Rio Grande do Sul"),
    ("RO", "Rondônia"),
    ("RR", "Roraima"),
    ("SC", "Santa Catarina"),
    ("SP", "São Paulo"),
    ("SE", "Sergipe"),
    ("TO", "Tocantins"),
)
STATE_CODES = frozenset(code for code, _ in STATES)


class LocalitiesUnavailableError(Exception):
    """IBGE could not be reached or answered something unusable."""


def _fetch_json(url: str) -> object:
    """Fetch ``url`` from IBGE and decode the JSON body (at most 2 MiB).

    Args:
        url: IBGE API URL (fixed https host).

    Returns:
        The decoded JSON value, still unvalidated.

    Raises:
        LocalitiesUnavailableError: Network failure, oversized body or invalid JSON.
    """
    request = urllib.request.Request(url, headers={"Accept": "application/json"})
    try:
        # The URL is always IBGE_BASE (a fixed https host), never user input.
        with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:
            body = response.read(MAX_RESPONSE_BYTES + 1)
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        raise LocalitiesUnavailableError(str(exc)) from exc
    if len(body) > MAX_RESPONSE_BYTES:
        raise LocalitiesUnavailableError("response too large")
    try:
        return json.loads(body)
    except ValueError as exc:
        raise LocalitiesUnavailableError("invalid JSON") from exc


def _json_objects(data: object) -> list[dict[str, object]]:
    """Keep the JSON objects of a decoded list, skipping anything else."""
    if not isinstance(data, list):
        return []
    items = cast(list[object], data)
    return [cast(dict[str, object], item) for item in items if isinstance(item, dict)]


def list_states() -> list[dict[str, str]]:
    """List the 27 states, ordered by name.

    Always answers: IBGE first (cached), the static list when IBGE fails or
    returns an unexpected list.

    Returns:
        One ``{"sigla": ..., "nome": ...}`` dict per state.
    """
    cached = cache.get("localities:states")
    if cached is not None:
        return cached
    try:
        data = _fetch_json(f"{IBGE_BASE}/estados?orderBy=nome")
    except LocalitiesUnavailableError:
        data = None
    states = [
        {"sigla": sigla, "nome": nome}
        for item in _json_objects(data)
        if isinstance(sigla := item.get("sigla"), str)
        and sigla in STATE_CODES
        and isinstance(nome := item.get("nome"), str)
        and nome
    ]
    if len(states) != len(STATE_CODES):
        logger.warning("IBGE states unavailable; using the static list")
        return [{"sigla": code, "nome": name} for code, name in sorted(STATES, key=lambda s: s[1])]
    cache.set("localities:states", states, CACHE_SECONDS)
    return states


def list_municipalities(state: str) -> list[str]:
    """List the municipality names of ``state`` (a UF code), ordered by name.

    Args:
        state: Two-letter UF code, such as ``"MG"``.

    Returns:
        The city names, cached after the first IBGE answer.

    Raises:
        ValueError: ``state`` is not one of the 27 UF codes.
        LocalitiesUnavailableError: IBGE failed; the caller answers 503 and the
            form falls back to a free-text city.
    """
    code = state.upper()
    if code not in STATE_CODES:
        raise ValueError("unknown state")
    key = f"localities:municipalities:{code}"
    cached = cache.get(key)
    if cached is not None:
        return cached
    data = _fetch_json(f"{IBGE_BASE}/estados/{code}/municipios?orderBy=nome")
    # IBGE already orders by name (accent-aware); keep it, drop duplicates.
    found = (
        nome for item in _json_objects(data) if isinstance(nome := item.get("nome"), str) and nome
    )
    names = list(dict.fromkeys(found))
    if not names:
        raise LocalitiesUnavailableError("empty municipality list")
    cache.set(key, names, CACHE_SECONDS)
    return names
