"""Grant the "Comercial" group view/change permissions on Lead (RF-12)."""

from django.db import migrations


def forward(apps, schema_editor):
    Group = apps.get_model("auth", "Group")
    Permission = apps.get_model("auth", "Permission")

    comercial, _ = Group.objects.get_or_create(name="Comercial")
    comercial.permissions.add(
        *Permission.objects.filter(
            content_type__app_label="leads",
            content_type__model="lead",
            codename__in=["view_lead", "change_lead"],
        )
    )


def reverse(apps, schema_editor):
    Group = apps.get_model("auth", "Group")
    Permission = apps.get_model("auth", "Permission")
    comercial, _ = Group.objects.get_or_create(name="Comercial")
    comercial.permissions.remove(
        *Permission.objects.filter(content_type__app_label="leads", content_type__model="lead")
    )


class Migration(migrations.Migration):
    dependencies = [
        ("leads", "0003_lead"),
        ("projects", "0002_permission_groups"),
    ]

    operations = [migrations.RunPython(forward, reverse)]
