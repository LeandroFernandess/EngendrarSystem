"""GET /api/services/ behaviour (RF-02, section 7.5)."""

from django.test import TestCase

from leads.models import Service

EXPECTED = (
    ("mechanical_design", "Desenvolvimento de projetos mecânicos, máquinas e dispositivos"),
    ("modeling_detailing", "Modelagem 3D e detalhamento técnico para fabricação"),
    ("components_assemblies", "Desenvolvimento de componentes e conjuntos mecânicos"),
    ("steel_structures", "Projetos e documentação de estruturas metálicas"),
    ("bom_documentation", "Elaboração de listas de materiais e documentação técnica"),
    ("technical_support", "Apoio técnico às equipes de engenharia e manutenção industrial"),
)


class ServicesApiTests(TestCase):
    """GET /api/services/ (RF-02)."""

    def setUp(self):
        # The seed migration already created the six services; tests start
        # from a controlled state and recreate only what they need.
        """Start from an empty service table."""
        Service.objects.all().delete()

    def make_services(self):
        """Create the six official services."""
        for order, (code, name) in enumerate(EXPECTED, start=1):
            Service.objects.create(code=code, name=name, display_order=order)

    def test_returns_the_six_official_services_in_display_order(self):
        """Returns the six official services in display order."""
        self.make_services()
        response = self.client.get("/api/services/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Content-Type"], "application/json")
        data = response.json()
        self.assertEqual(len(data), 6)
        self.assertEqual([item["code"] for item in data], [code for code, _ in EXPECTED])
        self.assertEqual([item["name"] for item in data], [name for _, name in EXPECTED])

    def test_returns_only_active_services(self):
        """Returns only active services."""
        self.make_services()
        Service.objects.filter(code="steel_structures").update(is_active=False)
        data = self.client.get("/api/services/").json()
        self.assertEqual(len(data), 5)
        self.assertNotIn("steel_structures", [item["code"] for item in data])

    def test_includes_description_field(self):
        """Each service has a description field."""
        self.make_services()
        Service.objects.filter(code="mechanical_design").update(description="Projetos completos.")
        data = self.client.get("/api/services/").json()
        first = data[0]
        self.assertEqual(first["code"], "mechanical_design")
        self.assertEqual(first["description"], "Projetos completos.")

    def test_empty_database_returns_empty_list(self):
        """Empty database returns empty list."""
        response = self.client.get("/api/services/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), [])

    def test_post_is_not_allowed(self):
        """POST returns 405."""
        response = self.client.post("/api/services/")
        self.assertEqual(response.status_code, 405)
