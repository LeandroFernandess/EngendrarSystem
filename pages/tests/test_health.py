"""Health endpoint behaviour (RNF-14)."""

from django.test import SimpleTestCase


class HealthEndpointTests(SimpleTestCase):
    """GET /health/ (RNF-14)."""

    def test_health_returns_200(self):
        """Health answers 200 with the ok status."""
        response = self.client.get("/health/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok"})

    def test_health_is_not_cached(self):
        """Health is never cached by proxies."""
        response = self.client.get("/health/")
        self.assertIn("no-cache", response["Cache-Control"])
