"""Static catalog of the published portfolio projects (RF-03, RF-04).

The site has no database: ``projects/catalog.json`` lists the projects in
display order and the files live in ``projects/static/projects/<slug>/``,
served by WhiteNoise with hashed, immutable URLs. To add or change a project,
edit the JSON and the files, then run ``collectstatic``.
"""

import json
from functools import cache
from pathlib import Path
from typing import TypedDict, cast

from django.templatetags.static import static

CATALOG_PATH = Path(__file__).resolve().parent / "catalog.json"
STATIC_PREFIX = "projects/"


class CatalogImage(TypedDict):
    """One image of the catalog: file under ``static/projects/``, size and alt text."""

    file: str
    width: int
    height: int
    alt: str


class CatalogProject(TypedDict):
    """One project of the catalog, as stored in ``catalog.json``."""

    slug: str
    title: str
    summary: str
    technical: str
    solves: str
    description: str
    cover: CatalogImage
    model: str | None
    images: list[CatalogImage]


class ImagePayload(TypedDict):
    """An image as the API and the shell send it: public URL, size and alt text."""

    url: str
    width: int
    height: int
    alt: str


@cache
def load_catalog() -> tuple[CatalogProject, ...]:
    """Read ``catalog.json`` once per process.

    Returns:
        The projects, in display order.
    """
    data = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    return tuple(cast(list[CatalogProject], data))


def find_project(slug: str) -> CatalogProject | None:
    """Return the project with this slug, or None when the catalog has none."""
    return next((project for project in load_catalog() if project["slug"] == slug), None)


def asset_url(file: str) -> str:
    """Return the public URL of a catalog file (hashed outside ``DEBUG``)."""
    return static(f"{STATIC_PREFIX}{file}")


def image_payload(image: CatalogImage) -> ImagePayload:
    """Serialize a catalog image for the API: URL, dimensions and alt text."""
    return {
        "url": asset_url(image["file"]),
        "width": image["width"],
        "height": image["height"],
        "alt": image["alt"],
    }


def model_url(project: CatalogProject) -> str | None:
    """Return the public URL of the project's .glb model, or None without one."""
    return asset_url(project["model"]) if project["model"] else None
