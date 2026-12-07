"""Grant the "Comercial" group view/change permissions on ContactMessage
(RF-12, partial in this sprint — Lead permissions arrive in Sprint 6)."""

from django.db import migrations


def forward(apps, schema_editor):
    Group = apps.get_model("auth", "Group")
    Permission = apps.get_model("auth", "Permission")

    comercial, _ = Group.objects.get_or_create(name="Comercial")
    comercial.permissions.add(
        *Permission.objects.filter(
            content_type__app_label="contacts", codename__in=["view_contactmessage", "change_contactmessage"]
        )
    )


def reverse(apps, schema_editor):
    Group = apps.get_model("auth", "Group")
    Permission = apps.get_model("auth", "Permission")
    comercial, _ = Group.objects.get_or_create(name="Comercial")
    comercial.permissions.remove(
        *Permission.objects.filter(content_type__app_label="contacts")
    )


class Migration(migrations.Migration):
    dependencies = [
        ("contacts", "0001_initial"),
        ("projects", "0002_permission_groups"),
    ]

    operations = [migrations.RunPython(forward, reverse)]
