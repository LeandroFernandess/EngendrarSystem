"""Root URL configuration for EngendrarSystem."""

from django.contrib import admin
from django.urls import path

from core import settings
from pages import views as pages_views

urlpatterns = [
    # Admin at a non-default path (RNF-06)
    path(settings.ADMIN_URL, admin.site.urls),
    # Health probe with database check (RNF-14)
    path("health/", pages_views.health, name="health"),
]
