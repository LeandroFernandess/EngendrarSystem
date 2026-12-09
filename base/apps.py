"""Base app configuration."""

from django.apps import AppConfig


class BaseConfig(AppConfig):
    """Registers the base app: shared infrastructure (no business models of its own)."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "base"
    verbose_name = "Base"
