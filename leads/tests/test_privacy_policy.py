"""GET /api/privacy-policy/ — the RF-13 content endpoint."""

from django.conf import settings
from django.test import SimpleTestCase


class PrivacyPolicyApiTests(SimpleTestCase):
    """GET /api/privacy-policy/ (RF-13)."""

    def test_returns_version_and_html(self):
        """Answers the policy version and the rendered HTML."""
        response = self.client.get("/api/privacy-policy/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Content-Type"], "application/json")
        self.assertEqual(response["Cache-Control"], "public, max-age=300")
        data = response.json()
        self.assertEqual(data["version"], settings.PRIVACY_POLICY_VERSION)
        self.assertIn("<h2>1. Quem é o controlador dos dados</h2>", data["html"])
        self.assertIn("Engendrar Soluções Mecânicas Ltda", data["html"])
        self.assertIn("Seus direitos", data["html"])

    def test_only_public_content_is_served(self):
        """The internal draft header and appendix are never served."""
        data = self.client.get("/api/privacy-policy/").json()
        self.assertNotIn("Status:", data["html"])
        self.assertNotIn("Fonte da página:", data["html"])
        self.assertNotIn("Apêndice interno", data["html"])
        self.assertNotIn("Checklist de liberação", data["html"])
        self.assertNotIn("FIM DO CONTEÚDO PÚBLICO", data["html"])

    def test_other_methods_are_not_allowed(self):
        """Methods other than GET return 405."""
        response = self.client.post("/api/privacy-policy/")
        self.assertEqual(response.status_code, 405)
