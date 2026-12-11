"""Base app configuration."""

from importlib import import_module

from django.apps import AppConfig


class BaseConfig(AppConfig):
    """Registers the base app: shared infrastructure (no business models of its own)."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "base"
    verbose_name = "Base"

    def ready(self) -> None:
        """Register the e-mail system checks (RF-11, D-20)."""
        import_module("base.checks")
