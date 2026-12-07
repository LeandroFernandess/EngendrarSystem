"""Health endpoint behaviour (RNF-14)."""

from unittest import mock

from django.test import TestCase


class HealthEndpointTests(TestCase):
    def test_health_returns_200_when_database_is_reachable(self):
        response = self.client.get("/health/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok"})

    def test_health_returns_503_when_database_fails(self):
        with mock.patch("pages.views.connection.cursor", side_effect=Exception("db down")):
            response = self.client.get("/health/")
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json(), {"status": "unavailable"})
