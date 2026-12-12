"""The official services offered by Engendrar (PRD table 1.2, RF-02).

Static list in display order: the site has no database. ``GET /api/services/``
and the "Seja um cliente" form read it from here.
"""

from typing import NamedTuple


class Service(NamedTuple):
    """One official service: stable code, public name and optional description."""

    code: str
    name: str
    description: str = ""


SERVICES: tuple[Service, ...] = (
    Service("mechanical_design", "Desenvolvimento de projetos mecânicos, máquinas e dispositivos"),
    Service("modeling_detailing", "Modelagem 3D e detalhamento técnico para fabricação"),
    Service("components_assemblies", "Desenvolvimento de componentes e conjuntos mecânicos"),
    Service("steel_structures", "Projetos e documentação de estruturas metálicas"),
    Service("bom_documentation", "Elaboração de listas de materiais e documentação técnica"),
    Service(
        "technical_support",
        "Apoio técnico às equipes de engenharia e manutenção industrial",
    ),
)


def service_names(codes: list[str]) -> list[str]:
    """Return the names of the given service codes, in the catalog order."""
    wanted = set(codes)
    return [service.name for service in SERVICES if service.code in wanted]
