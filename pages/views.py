"""Public shell views (RF-01): SPA shell with per-route SEO, 404 and health."""

from urllib.parse import urljoin

from django.conf import settings
from django.http import HttpRequest, HttpResponse, JsonResponse
from django.shortcuts import render
from django.views.decorators.cache import never_cache

from projects.catalog import find_project, image_payload, load_catalog

from .hero import HeroImages, hero_images
from .seo import json_ld, seo_for_route

SHELL_TEMPLATE = "pages/spa.html"
DEFAULT_OG_ALT = "Engendrar Soluções Mecânicas — projetos mecânicos e documentação"


def _first_published_cover() -> dict[str, str | int] | None:
    """Find the first cover of the catalog, for the LCP preload on /projetos.

    The shell already knows the image, so the browser discovers it before the
    React data fetch (RNF-03, D-13).

    Returns:
        ``{"url", "width", "height"}``, or None with an empty catalog.
    """
    catalog = load_catalog()
    if not catalog:
        return None
    cover = image_payload(catalog[0]["cover"])
    return {"url": cover["url"], "width": cover["width"], "height": cover["height"]}


def _og_image(route: str, slug: str | None, hero: HeroImages | None) -> tuple[str, str]:
    """Pick the absolute Open Graph image and its alt text for a route.

    Args:
        route: The public route being rendered.
        slug: Project slug, when the route is a project detail.
        hero: Hero data of the home, when it was rendered.

    Returns:
        ``(url, alt)``; both empty when the catalog and the hero are missing.
    """
    if route == "/" and hero:
        return urljoin(settings.SITE_URL, hero["src"]), DEFAULT_OG_ALT
    project = find_project(slug) if slug else None
    if project is None:
        catalog = load_catalog()
        if not catalog:
            return "", ""
        project = catalog[0]
    cover = image_payload(project["cover"])
    return urljoin(settings.SITE_URL, cover["url"]), cover["alt"] or project["title"]


def spa_shell(request: HttpRequest, route: str, slug: str | None = None) -> HttpResponse:
    """Render the SPA shell for a known public route (D-02, D-13).

    Args:
        request: The incoming request.
        route: Public route, such as ``/projetos/{slug}``.
        slug: Project slug, when the route is a project detail.

    Every shell carries the hero data, so the home hero has its photo even when
    the visit starts on another route and reaches "Início" without a reload;
    only the home shell preloads it (LCP).

    Returns:
        The shell with SEO, JSON-LD, cover preload and hero data.
    """
    hero = hero_images()
    seo = seo_for_route(route, slug)
    seo["image"], seo["image_alt"] = _og_image(route, slug, hero)
    return render(
        request,
        SHELL_TEMPLATE,
        {
            "seo": seo,
            "json_ld": json_ld(),
            "cover_preload": _first_published_cover() if route == "/projetos" else None,
            "hero": hero,
            "hero_preload": route == "/",
        },
    )


def spa_not_found(request: HttpRequest, exception: Exception | None = None) -> HttpResponse:
    """Handle 404: render the SPA shell with HTTP 404 and noindex (RF-01, RNF-09).

    Args:
        request: The incoming request.
        exception: The exception Django passed to the 404 handler, unused.

    Returns:
        The shell with the 404 status.
    """
    seo = seo_for_route("/404")
    seo["image"], seo["image_alt"] = _og_image("/404", None, None)
    response = render(
        request,
        SHELL_TEMPLATE,
        {
            "seo": seo,
            "json_ld": json_ld(),
            "cover_preload": None,
            "hero": hero_images(),
            "hero_preload": False,
        },
    )
    response.status_code = 404
    return response


def spa_project_detail(request: HttpRequest, slug: str) -> HttpResponse:
    """Render the SPA shell for /projetos/{slug} (RF-04, section 7.5).

    Args:
        request: The incoming request.
        slug: Project slug from the URL.

    Returns:
        The shell with the project's SEO tags; 404 when the slug is not in
        the catalog.
    """
    if find_project(slug) is None:
        return spa_not_found(request)
    return spa_shell(request, route="/projetos/{slug}", slug=slug)


def robots_txt(request: HttpRequest) -> HttpResponse:
    """Serve robots.txt: block /api/, point to the sitemap (RNF-09)."""
    lines = [
        "User-agent: *",
        "Disallow: /api/",
        "",
        f"Sitemap: {settings.SITE_URL}/sitemap.xml",
    ]
    return HttpResponse("\n".join(lines), content_type="text/plain; charset=utf-8")


@never_cache
def health(request: HttpRequest) -> JsonResponse:
    """Report that the application answers (RNF-14).

    The site has no database, so there is no dependency to check. Exempt from
    the HTTPS redirect via ``SECURE_REDIRECT_EXEMPT``.

    Args:
        request: The incoming request.

    Returns:
        200 ``{"status": "ok"}``.
    """
    return JsonResponse({"status": "ok"})
