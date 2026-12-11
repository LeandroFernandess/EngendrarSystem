"""Public shell views (RF-01): SPA shell with per-route SEO, 404 and health."""

from django.conf import settings
from django.db import connection
from django.http import HttpRequest, HttpResponse, JsonResponse
from django.shortcuts import render
from django.views.decorators.cache import never_cache

from projects.models import Project, image_dimensions

from .hero import hero_images
from .seo import json_ld, seo_for_route

SHELL_TEMPLATE = "pages/spa.html"


def _first_published_cover() -> dict[str, str | int | None] | None:
    """Find the first published cover, for the LCP preload on /projetos.

    The shell already knows the image, so the browser discovers it before the
    React data fetch (RNF-03, D-13).

    Returns:
        ``{"url", "width", "height"}``, or None without a published cover.
    """
    try:
        first = Project.objects.filter(is_published=True).order_by("display_order", "title").first()
        if first and first.cover_image:
            width, height = image_dimensions(first.cover_image)
            return {"url": first.cover_image.url, "width": width, "height": height}
    except Exception:
        return None
    return None


def spa_shell(request: HttpRequest, route: str, slug: str | None = None) -> HttpResponse:
    """Render the SPA shell for a known public route (D-02, D-13)."""
    return render(
        request,
        SHELL_TEMPLATE,
        {
            "seo": seo_for_route(route, slug),
            "json_ld": json_ld(),
            "cover_preload": _first_published_cover() if route == "/projetos" else None,
            "hero": hero_images() if route == "/" else None,
        },
    )


def spa_not_found(request: HttpRequest, exception: Exception | None = None) -> HttpResponse:
    """Handle 404: render the SPA shell with HTTP 404 and noindex (RF-01, RNF-09)."""
    response = render(
        request,
        SHELL_TEMPLATE,
        {"seo": seo_for_route("/404"), "json_ld": json_ld(), "cover_preload": None, "hero": None},
    )
    response.status_code = 404
    return response


def spa_project_detail(request: HttpRequest, slug: str) -> HttpResponse:
    """Render the SPA shell for /projetos/{slug} (RF-04, section 7.5).

    Args:
        request: The incoming request.
        slug: Project slug from the URL.

    Returns:
        The shell with the project's SEO tags; 404 when the slug does not
        exist or the project is unpublished.
    """
    if not Project.objects.filter(slug=slug, is_published=True).exists():
        return spa_not_found(request)
    return spa_shell(request, route="/projetos/{slug}", slug=slug)


def robots_txt(request: HttpRequest) -> HttpResponse:
    """Serve robots.txt: block ADMIN_URL and /api/, point to the sitemap (RNF-09)."""
    lines = [
        "User-agent: *",
        f"Disallow: /{settings.ADMIN_URL}",
        "Disallow: /api/",
        "",
        f"Sitemap: {settings.SITE_URL}/sitemap.xml",
    ]
    return HttpResponse("\n".join(lines), content_type="text/plain; charset=utf-8")


@never_cache
def health(request: HttpRequest) -> JsonResponse:
    """Report health with a database check (RNF-14).

    Exempt from the HTTPS redirect via ``SECURE_REDIRECT_EXEMPT``.

    Args:
        request: The incoming request.

    Returns:
        200 ``{"status": "ok"}`` or 503 ``{"status": "unavailable"}``.
    """
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
    except Exception:
        return JsonResponse({"status": "unavailable"}, status=503)
    return JsonResponse({"status": "ok"})
