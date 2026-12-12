"""Sitemaps for public routes and published projects (RNF-09).

The Sites framework is not installed; domain and protocol come from
``SITE_URL``. Project entries come from the static catalog.
"""

from urllib.parse import urlsplit

from django.conf import settings
from django.contrib.sitemaps import Sitemap

from projects.catalog import CatalogProject, load_catalog

_PROTOCOL: str = urlsplit(str(settings.SITE_URL)).scheme or "http"

_ROUTES = (
    ("/", 1.0, "weekly"),
    ("/projetos", 0.9, "weekly"),
    ("/seja-cliente", 0.9, "monthly"),
    ("/politica-de-privacidade", 0.3, "yearly"),
)


class StaticRouteSitemap(Sitemap[tuple[str, float, str]]):
    """Sitemap of the public routes; each item is ``(path, priority, changefreq)``."""

    protocol = _PROTOCOL

    def items(self) -> tuple[tuple[str, float, str], ...]:
        """List the public, indexable routes."""
        return _ROUTES

    def location(self, item: tuple[str, float, str]) -> str:
        """Return the path of the route."""
        return item[0]

    def priority(self, item: tuple[str, float, str]) -> float:
        """Return the relative priority, 0.0 to 1.0."""
        return item[1]

    def changefreq(self, item: tuple[str, float, str]) -> str:
        """Return the expected change frequency (``weekly``, ``monthly``, ...)."""
        return item[2]


class CatalogProjectSitemap(Sitemap[CatalogProject]):
    """Sitemap of the published projects in the static catalog."""

    protocol = _PROTOCOL

    def items(self) -> tuple[CatalogProject, ...]:
        """List the published projects, in catalog order."""
        return load_catalog()

    def location(self, item: CatalogProject) -> str:
        """Return the public path of the project."""
        return f"/projetos/{item['slug']}"

    def priority(self, item: CatalogProject) -> float:
        """Return the relative priority of a project page."""
        return 0.8

    def changefreq(self, item: CatalogProject) -> str:
        """Return the expected change frequency of a project page."""
        return "monthly"


SITEMAPS = {"static": StaticRouteSitemap, "projects": CatalogProjectSitemap}
