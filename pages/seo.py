"""Per-route SEO metadata for the SPA shell (RNF-09, D-13).

The Django-rendered shell is the SEO source of truth (title, description,
canonical, Open Graph) so no metadata depends on client-side JS.
Project-specific titles/resumos from the database are added in Sprint 3
(D-13). JSON-LD LocalBusiness is embedded in the shell (Sprint 2).
"""

import json

from django.conf import settings
from django.utils.safestring import mark_safe

_BRAND = "Engendrar Soluções Mecânicas"

ROUTES: dict[str, dict[str, str | bool]] = {
    "/": {
        "title": f"{_BRAND} — Projetos que conectam ideias à fabricação",
        "description": (
            "Apoio técnico externo em projeto mecânico, modelagem 3D e "
            "documentação para fabricação, em Contagem/MG e região — sob "
            "demanda pontual ou recorrente."
        ),
    },
    "/projetos": {
        "title": f"Projetos mecânicos com visualização 3D — {_BRAND}",
        "description": (
            "Conheça projetos mecânicos, conjuntos e estruturas já "
            "desenvolvidos pela Engendrar, com modelos 3D interativos e "
            "documentação para fabricação."
        ),
    },
    "/central-tecnica": {
        "title": f"Central técnica — {_BRAND}",
        "description": (
            "Conteúdo técnico da Engendrar Soluções Mecânicas: artigos, "
            "normas e materiais de apoio para fabricação. Em desenvolvimento."
        ),
    },
    "/contato": {
        "title": f"Contato — {_BRAND}",
        "description": (
            "Fale com a Engendrar Soluções Mecânicas por e-mail ou WhatsApp "
            "para solicitar orçamento de projetos mecânicos e modelagem 3D."
        ),
    },
    "/seja-cliente": {
        "title": f"Seja um cliente — {_BRAND}",
        "description": (
            "Envie sua demanda de projeto mecânico, modelagem 3D ou "
            "documentação técnica. A Engendrar responde em até 1 dia útil."
        ),
    },
    "/politica-de-privacidade": {
        "title": f"Política de Privacidade — {_BRAND}",
        "description": (
            "Política de privacidade e proteção de dados pessoais (LGPD) da "
            "Engendrar Soluções Mecânicas Ltda."
        ),
    },
    "/404": {
        "title": f"Página não encontrada — {_BRAND}",
        "description": "O endereço acessado não existe ou foi movido.",
        "noindex": True,
    },
}

DEFAULT_ROUTE = "/404"


def seo_for_route(route: str, slug: str | None = None) -> dict[str, str | bool]:
    """Build the SEO context for one shell route."""
    key = route
    if key not in ROUTES and key.startswith("/projetos/"):
        # /projetos/{slug}: project-specific metadata arrives in Sprint 3
        # (D-13); until then reuse the projects route metadata.
        key = "/projetos"
    metadata = ROUTES.get(key, ROUTES[DEFAULT_ROUTE])
    path = route.format(slug=slug) if slug else route
    return {
        "title": metadata["title"],
        "description": metadata["description"],
        "canonical": f"{settings.SITE_URL}{path}",
        "noindex": bool(metadata.get("noindex", False)),
        # Home only: preloads the hero image variants (RF-02, RNF-03).
        "preload_hero": route == "/",
    }


def json_ld() -> str:
    """JSON-LD LocalBusiness with nonce in the shell (RNF-09, D-10).

    Static, code-controlled data (no user input) -> safe to embed directly.
    The full matrix address is pending (DP-17); locality/region are published.
    """
    data = {
        "@context": "https://schema.org",
        "@type": "LocalBusiness",
        "name": "Engendrar Soluções Mecânicas",
        "legalName": "Engendrar Soluções Mecânicas Ltda",
        "taxID": "70.166.313/0001-08",
        "url": settings.SITE_URL,
        # Public contact e-mail of the business (PRD tables 1.1/9.3): fixed
        # company data, never an environment-dependent test value.
        "email": "engendrarsolucoesmecanicas@gmail.com",
        "address": {
            "@type": "PostalAddress",
            "addressLocality": "Cataguases",
            "addressRegion": "MG",
            "addressCountry": "BR",
        },
        "areaServed": [
            {"@type": "City", "name": "Contagem"},
            {"@type": "State", "name": "Minas Gerais"},
        ],
    }
    return mark_safe(json.dumps(data, ensure_ascii=False))
