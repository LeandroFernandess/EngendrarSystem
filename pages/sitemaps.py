"""Sitemaps for public routes (RNF-09).

Published projects get a `ProjectSitemap` in Sprint 3 (RF-03/RNF-09). The
Sites framework is not installed; domain and protocol come from SITE_URL.
"""

from urllib.parse import urlsplit

from django.conf import settings
from django.contrib.sitemaps import Sitemap

_split = urlsplit(settings.SITE_URL)
_PROTOCOL = _split.scheme or "http"
# The domain comes from get_current_site(request) (RequestSite without the
# Sites framework): in Fase 1 it is localhost:8000; in production, DOMAIN.

# Public, indexable routes (RF-07: Central técnica is indexable).
_ROUTES = (
    ("/", 1.0, "weekly"),
    ("/projetos", 0.9, "weekly"),
    ("/central-tecnica", 0.6, "monthly"),
    ("/contato", 0.7, "monthly"),
    ("/seja-cliente", 0.9, "monthly"),
    ("/politica-de-privacidade", 0.3, "yearly"),
)


class StaticRouteSitemap(Sitemap):
    protocol = _PROTOCOL

    def items(self):
        return _ROUTES

    def location(self, item):
        return item[0]

    def priority(self, item):
        return item[1]

    def changefreq(self, item):
        return item[2]


SITEMAPS = {"static": StaticRouteSitemap}
