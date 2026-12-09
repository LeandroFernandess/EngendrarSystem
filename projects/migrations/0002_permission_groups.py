"""Create the permission groups (RF-12, RNF-06).

- "Conteúdo": CRUD of Project/ProjectImage and view of Service (leads).
- "Comercial": created now; permissions for Lead/ContactMessage land in
  Sprints 5-6, when those models exist. Lead deletion stays superuser-only.

Django's default model permissions (``add_/change_/delete_/view_<model>``)
gate the Admin. Content types and permissions are normally created by the
post-migrate signal — AFTER data migrations — so this migration creates
them explicitly before assigning (otherwise ``permissions.set`` runs empty).
"""

from typing import TYPE_CHECKING, cast

from django.apps.registry import Apps
from django.db import migrations
from django.db.backends.base.schema import BaseDatabaseSchemaEditor

if TYPE_CHECKING:  # real models only for the type checker; migrations use historical ones
    from django.contrib.auth.models import Group, Permission

CONTENT_PERMISSIONS = (
    "add_project",
    "change_project",
    "delete_project",
    "view_project",
    "add_projectimage",
    "change_projectimage",
    "delete_projectimage",
    "view_projectimage",
)


def _ensure_app_permissions(app_label: str) -> None:
    """Create missing content types and default permissions for one app.

    Uses the real app registry: inside RunPython the historical ``apps``
    stub does not carry ``models_module``, which create_contenttypes needs.
    The app's own schema (0001) is already applied at this point, so the
    real models match the database.
    """
    from django.apps import apps
    from django.contrib.auth.management import create_permissions
    from django.contrib.contenttypes.management import create_contenttypes

    app_config = apps.get_app_config(app_label)
    create_contenttypes(app_config, verbosity=0, interactive=False)
    create_permissions(app_config, verbosity=0, interactive=False)


def create_groups(apps: Apps, schema_editor: BaseDatabaseSchemaEditor) -> None:
    """Create the Conteúdo and Comercial groups with their initial permissions."""
    Group = cast("type[Group]", apps.get_model("auth", "Group"))
    Permission = cast("type[Permission]", apps.get_model("auth", "Permission"))

    _ensure_app_permissions("projects")
    _ensure_app_permissions("leads")

    conteudo, _ = Group.objects.get_or_create(name="Conteúdo")
    comercial, _ = Group.objects.get_or_create(name="Comercial")

    perms = Permission.objects.filter(
        content_type__app_label="projects", codename__in=CONTENT_PERMISSIONS
    ) | Permission.objects.filter(content_type__app_label="leads", codename="view_service")
    conteudo.permissions.set(perms)
    # Lead/ContactMessage permissions for "Comercial" are added in Sprints 5-6.
    comercial.permissions.clear()


def remove_groups(apps: Apps, schema_editor: BaseDatabaseSchemaEditor) -> None:
    """Delete both groups."""
    Group = cast("type[Group]", apps.get_model("auth", "Group"))
    Group.objects.filter(name__in=["Conteúdo", "Comercial"]).delete()


class Migration(migrations.Migration):
    """Permission groups of the Admin (RF-12, RNF-06)."""

    dependencies = [
        ("projects", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(create_groups, remove_groups),
    ]
