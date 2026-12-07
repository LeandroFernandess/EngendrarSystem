"""Seed the six official services (PRD table 1.2, RF-02).

Idempotent: re-running does not duplicate services (key: code).
"""

from django.db import migrations

SERVICES = (
    ("mechanical_design", "Desenvolvimento de projetos mecânicos, máquinas e dispositivos"),
    ("modeling_detailing", "Modelagem 3D e detalhamento técnico para fabricação"),
    ("components_assemblies", "Desenvolvimento de componentes e conjuntos mecânicos"),
    ("steel_structures", "Projetos e documentação de estruturas metálicas"),
    ("bom_documentation", "Elaboração de listas de materiais e documentação técnica"),
    ("technical_support", "Apoio técnico às equipes de engenharia e manutenção industrial"),
)


def seed_services(apps, schema_editor):
    Service = apps.get_model("leads", "Service")
    for display_order, (code, name) in enumerate(SERVICES, start=1):
        Service.objects.update_or_create(
            code=code,
            defaults={
                "name": name,
                "is_active": True,
                "display_order": display_order,
            },
        )


def unseed_services(apps, schema_editor):
    Service = apps.get_model("leads", "Service")
    Service.objects.filter(code__in=[code for code, _ in SERVICES]).delete()


class Migration(migrations.Migration):

    dependencies = [
        ("leads", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(seed_services, unseed_services),
    ]
