"""Brazilian states and municipalities for the lead form (IBGE Localidades API).

The browser never calls IBGE directly: the SPA asks this server (same
origin, so the CSP keeps ``connect-src 'self'`` and the visitor's IP is not
shared with a third party). Responses are cached for days — the territorial
division changes rarely — and the form keeps working when IBGE is down:
states fall back to the static list below and the city stays a free-text
field (the server validation of ``city`` does not depend on this module).
"""

import json
import logging
import urllib.error
import urllib.request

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


class LocalitiesUnavailable(Exception):
    """IBGE could not be reached or answered something unusable."""


def _fetch_json(url: str):
    request = urllib.request.Request(url, headers={"Accept": "application/json"})
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:  # noqa: S310 — fixed https host
            body = response.read(MAX_RESPONSE_BYTES + 1)
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        raise LocalitiesUnavailable(str(exc)) from exc
    if len(body) > MAX_RESPONSE_BYTES:
        raise LocalitiesUnavailable("response too large")
    try:
        return json.loads(body)
    except ValueError as exc:
        raise LocalitiesUnavailable("invalid JSON") from exc


def list_states() -> list[dict[str, str]]:
    """The 27 states as ``{"sigla", "nome"}``, ordered by name.

    Always answers: IBGE first (cached), the static list when it fails.
    """
    cached = cache.get("localities:states")
    if cached is not None:
        return cached
    try:
        data = _fetch_json(f"{IBGE_BASE}/estados?orderBy=nome")
        states = [
            {"sigla": item["sigla"], "nome": item["nome"]}
            for item in data
            if isinstance(item, dict) and item.get("sigla") in STATE_CODES and item.get("nome")
        ]
        if len(states) != len(STATE_CODES):
            raise LocalitiesUnavailable("unexpected state list")
    except LocalitiesUnavailable, KeyError, TypeError:
        logger.warning("IBGE states unavailable; using the static list")
        return [{"sigla": code, "nome": name} for code, name in sorted(STATES, key=lambda s: s[1])]
    cache.set("localities:states", states, CACHE_SECONDS)
    return states


def list_municipalities(state: str) -> list[str]:
    """Municipality names of ``state`` (a valid UF code), ordered by name.

    Raises ``ValueError`` for an unknown UF and ``LocalitiesUnavailable``
    when IBGE fails (the caller answers 503 and the form falls back to a
    free-text city).
    """
    code = state.upper()
    if code not in STATE_CODES:
        raise ValueError("unknown state")
    key = f"localities:municipalities:{code}"
    cached = cache.get(key)
    if cached is not None:
        return cached
    data = _fetch_json(f"{IBGE_BASE}/estados/{code}/municipios?orderBy=nome")
    try:
        # IBGE already orders by name (accent-aware); keep it, drop duplicates.
        found = (item["nome"] for item in data if isinstance(item, dict) and item.get("nome"))
        names = list(dict.fromkeys(found))
    except TypeError as exc:
        raise LocalitiesUnavailable("unexpected municipality list") from exc
    if not names:
        raise LocalitiesUnavailable("empty municipality list")
    cache.set(key, names, CACHE_SECONDS)
    return names
