"""Grant the "Comercial" group view/change permissions on Lead (RF-12)."""

from typing import TYPE_CHECKING, cast

from django.apps.registry import Apps
from django.db import migrations
from django.db.backends.base.schema import BaseDatabaseSchemaEditor

if TYPE_CHECKING:  # real models only for the type checker; migrations use historical ones
    from django.contrib.auth.models import Group, Permission


def forward(apps: Apps, schema_editor: BaseDatabaseSchemaEditor) -> None:
    """Give the Comercial group view and change permissions on Lead."""
    Group = cast("type[Group]", apps.get_model("auth", "Group"))
    Permission = cast("type[Permission]", apps.get_model("auth", "Permission"))

    comercial, _ = Group.objects.get_or_create(name="Comercial")
    comercial.permissions.add(
        *Permission.objects.filter(
            content_type__app_label="leads",
            content_type__model="lead",
            codename__in=["view_lead", "change_lead"],
        )
    )


def reverse(apps: Apps, schema_editor: BaseDatabaseSchemaEditor) -> None:
    """Remove those permissions from the Comercial group."""
    Group = cast("type[Group]", apps.get_model("auth", "Group"))
    Permission = cast("type[Permission]", apps.get_model("auth", "Permission"))
    comercial, _ = Group.objects.get_or_create(name="Comercial")
    comercial.permissions.remove(
        *Permission.objects.filter(content_type__app_label="leads", content_type__model="lead")
    )


class Migration(migrations.Migration):
    """Comercial permissions on leads."""

    dependencies = [
        ("leads", "0003_lead"),
        ("projects", "0002_permission_groups"),
    ]

    operations = [migrations.RunPython(forward, reverse)]
