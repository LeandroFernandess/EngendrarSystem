"""Root URL configuration for EngendrarSystem."""

from django.conf import settings
from django.contrib import admin
from django.contrib.sitemaps.views import sitemap
from django.urls import path, re_path
from django.views.generic import RedirectView
from django.views.static import serve as media_serve

from contacts import views as contacts_views
from leads import views as leads_views
from leads.views import lead_create, privacy_policy
from pages import sitemaps
from pages import views as pages_views
from projects import views as projects_views

# Unknown routes render the SPA shell with HTTP 404 (RF-01, section 7.5).
handler404 = "pages.views.spa_not_found"

urlpatterns = [
    # Admin at a non-default path (RNF-06)
    path(settings.ADMIN_URL, admin.site.urls),
    # Health probe with database check (RNF-14)
    path("health/", pages_views.health, name="health"),
    # CSRF bootstrap for the SPA forms (section 7.5)
    path("api/csrf/", contacts_views.csrf_token, name="api-csrf"),
    # Read APIs (section 7.5)
    path("api/services/", leads_views.services_list, name="api-services"),
    path("api/localidades/ufs/", leads_views.states_list, name="api-states"),
    path(
        "api/localidades/ufs/<str:state>/municipios/",
        leads_views.municipalities_list,
        name="api-municipalities",
    ),
    # Write APIs (section 7.5; RF-08 contact and RF-09 WhatsApp)
    path("api/contact/", contacts_views.contact_create, name="api-contact"),
    path("api/whatsapp/", contacts_views.whatsapp_redirect, name="api-whatsapp"),
    # Lead creation (RF-10) and the privacy policy content (RF-13)
    path("api/leads/", lead_create, name="api-leads"),
    path("api/privacy-policy/", privacy_policy, name="api-privacy-policy"),
    path("api/projects/", projects_views.project_list, name="api-projects"),
    path(
        "api/projects/<slug:slug>/",
        projects_views.project_detail,
        name="api-project-detail",
    ),
    # SEO technical infrastructure (RNF-09)
    path("sitemap.xml", sitemap, {"sitemaps": sitemaps.SITEMAPS}, name="sitemap"),
    path("robots.txt", pages_views.robots_txt, name="robots"),
    # SPA shell routes (RF-01); /projetos/{slug} validates the published
    # project against the database (RF-04).
    path("", pages_views.spa_shell, kwargs={"route": "/"}),
    path("projetos", pages_views.spa_shell, kwargs={"route": "/projetos"}),
    path("projetos/<slug:slug>", pages_views.spa_project_detail, name="spa-project-detail"),
    path("central-tecnica", pages_views.spa_shell, kwargs={"route": "/central-tecnica"}),
    # /contato left the navigation (2026-12-08): old links go to the lead form.
    path("contato", RedirectView.as_view(url="/seja-cliente", permanent=True)),
    path("seja-cliente", pages_views.spa_shell, kwargs={"route": "/seja-cliente"}),
    path(
        "politica-de-privacidade",
        pages_views.spa_shell,
        kwargs={"route": "/politica-de-privacidade"},
    ),
]

# Media serving for local development and the compose stack: production
# routes /media to the dedicated nginx service (D-09) before the app, so
# this fallback only serves requests that reach Django directly.
urlpatterns += [
    re_path(
        r"^media/(?P<path>.*)$",
        media_serve,
        {"document_root": settings.MEDIA_ROOT},
    ),
]
