"""Grant the "Comercial" group view/change permissions on ContactMessage
(RF-12, partial in this sprint — Lead permissions arrive in Sprint 6)."""

from typing import TYPE_CHECKING, cast

from django.apps.registry import Apps
from django.db import migrations
from django.db.backends.base.schema import BaseDatabaseSchemaEditor

if TYPE_CHECKING:
    from django.contrib.auth.models import Group, Permission


def forward(apps: Apps, schema_editor: BaseDatabaseSchemaEditor) -> None:
    """Give the Comercial group view and change permissions on ContactMessage."""
    Group = cast("type[Group]", apps.get_model("auth", "Group"))
    Permission = cast("type[Permission]", apps.get_model("auth", "Permission"))

    comercial, _ = Group.objects.get_or_create(name="Comercial")
    comercial.permissions.add(
        *Permission.objects.filter(
            content_type__app_label="contacts", codename__in=["view_contactmessage", "change_contactmessage"]
        )
    )


def reverse(apps: Apps, schema_editor: BaseDatabaseSchemaEditor) -> None:
    """Remove those permissions from the Comercial group."""
    Group = cast("type[Group]", apps.get_model("auth", "Group"))
    Permission = cast("type[Permission]", apps.get_model("auth", "Permission"))
    comercial, _ = Group.objects.get_or_create(name="Comercial")
    comercial.permissions.remove(
        *Permission.objects.filter(content_type__app_label="contacts")
    )


class Migration(migrations.Migration):
    """Comercial permissions on contact messages."""

    dependencies = [
        ("contacts", "0001_initial"),
        ("projects", "0002_permission_groups"),
    ]

    operations = [migrations.RunPython(forward, reverse)]
