"""Root URL configuration for EngendrarSystem."""

from django.contrib import admin
from django.urls import path

from core import settings
from pages import views as pages_views

# Unknown routes render the SPA shell with HTTP 404 (RF-01, section 7.5).
handler404 = "pages.views.spa_not_found"

urlpatterns = [
    # Admin at a non-default path (RNF-06)
    path(settings.ADMIN_URL, admin.site.urls),
    # Health probe with database check (RNF-14)
    path("health/", pages_views.health, name="health"),
    # SPA shell routes (RF-01). /projetos/{slug} existence/published check
    # against the Project model lands in Sprint 3 (RF-04).
    path("", pages_views.spa_shell, kwargs={"route": "/"}),
    path("projetos", pages_views.spa_shell, kwargs={"route": "/projetos"}),
    path(
        "projetos/<slug:slug>",
        pages_views.spa_shell,
        kwargs={"route": "/projetos/{slug}"},
    ),
    path("central-tecnica", pages_views.spa_shell, kwargs={"route": "/central-tecnica"}),
    path("contato", pages_views.spa_shell, kwargs={"route": "/contato"}),
    path("seja-cliente", pages_views.spa_shell, kwargs={"route": "/seja-cliente"}),
    path(
        "politica-de-privacidade",
        pages_views.spa_shell,
        kwargs={"route": "/politica-de-privacidade"},
    ),
]
