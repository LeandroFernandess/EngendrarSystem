"""Pages app configuration."""

from django.apps import AppConfig


class PagesConfig(AppConfig):
    """Registers the pages app: the public SPA shell, SEO files and health."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "pages"
    verbose_name = "Pages"
