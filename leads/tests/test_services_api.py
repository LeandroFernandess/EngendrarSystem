"""GET /api/services/ behaviour (RF-02, section 7.5)."""

from django.test import SimpleTestCase

EXPECTED = (
    ("mechanical_design", "Desenvolvimento de projetos mecânicos, máquinas e dispositivos"),
    ("modeling_detailing", "Modelagem 3D e detalhamento técnico para fabricação"),
    ("components_assemblies", "Desenvolvimento de componentes e conjuntos mecânicos"),
    ("steel_structures", "Projetos e documentação de estruturas metálicas"),
    ("bom_documentation", "Elaboração de listas de materiais e documentação técnica"),
    ("technical_support", "Apoio técnico às equipes de engenharia e manutenção industrial"),
)


class ServicesApiTests(SimpleTestCase):
    """GET /api/services/ (RF-02)."""

    def test_returns_the_six_official_services_in_display_order(self):
        """Returns the six official services in display order."""
        response = self.client.get("/api/services/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Content-Type"], "application/json")
        data = response.json()
        self.assertEqual([item["code"] for item in data], [code for code, _ in EXPECTED])
        self.assertEqual([item["name"] for item in data], [name for _, name in EXPECTED])

    def test_includes_description_field(self):
        """Each service has a description field."""
        data = self.client.get("/api/services/").json()
        self.assertTrue(all("description" in item for item in data))

    def test_post_is_not_allowed(self):
        """POST returns 405."""
        response = self.client.post("/api/services/")
        self.assertEqual(response.status_code, 405)
