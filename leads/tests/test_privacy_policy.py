"""GET /api/privacy-policy/ — the RF-13 content endpoint."""

from django.conf import settings
from django.test import TestCase


class PrivacyPolicyApiTests(TestCase):
    def test_returns_version_and_html(self):
        response = self.client.get("/api/privacy-policy/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Content-Type"], "application/json")
        self.assertEqual(response["Cache-Control"], "public, max-age=300")
        data = response.json()
        self.assertEqual(data["version"], settings.PRIVACY_POLICY_VERSION)
        # The public content (after the internal draft header) contains the
        # controller table and the rights section.
        self.assertIn("<h2>1. Quem é o controlador dos dados</h2>", data["html"])
        self.assertIn("Engendrar Soluções Mecânicas Ltda", data["html"])
        self.assertIn("Seus direitos", data["html"])

    def test_only_public_content_is_served(self):
        data = self.client.get("/api/privacy-policy/").json()
        self.assertNotIn("Status:", data["html"])
        self.assertNotIn("Fonte da página:", data["html"])

    def test_other_methods_are_not_allowed(self):
        response = self.client.post("/api/privacy-policy/")
        self.assertEqual(response.status_code, 405)
