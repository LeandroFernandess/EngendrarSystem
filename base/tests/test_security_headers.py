"""Security headers on every response.

The CSP mode is baked into the settings at import time, so the mode
variants run in subprocesses with the target environment (same pattern as
the deployment-check validation).
"""

import os
import subprocess
import sys
from pathlib import Path

from django.test import SimpleTestCase

CSP_TARGET = "default-src 'self'"
BASE_DIR = Path(__file__).resolve().parents[2]


def run_with_env(env_extra: dict[str, str], args: list[str]) -> subprocess.CompletedProcess[str]:
    """Run a management command in a subprocess with extra environment variables."""
    env = {**os.environ, "DJANGO_SETTINGS_MODULE": "core.settings", **env_extra}
    return subprocess.run(
        [sys.executable, "manage.py", *args],
        capture_output=True,
        text=True,
        env=env,
        cwd=BASE_DIR,
        timeout=60,
    )


class SecurityHeaderTests(SimpleTestCase):
    """Security headers on every kind of response (D-10)."""

    def assert_headers(self, path: str):
        """Assert the security headers shared by every response."""
        response = self.client.get(path)
        policy = response.headers["Permissions-Policy"]
        for feature in ("camera=()", "geolocation=()", "clipboard-write=()"):
            self.assertIn(feature, policy)
        self.assertEqual(response.headers["Referrer-Policy"], "strict-origin-when-cross-origin")
        self.assertEqual(response.headers["Cross-Origin-Opener-Policy"], "same-origin")
        self.assertEqual(response.headers["X-Frame-Options"], "DENY")
        self.assertTrue(response.headers["X-Content-Type-Options"].endswith("nosniff"))
        return response

    def test_headers_on_the_spa_shell(self):
        """The SPA shell carries the security headers."""
        self.assert_headers("/")

    def test_headers_on_the_api(self):
        """The JSON API carries the security headers."""
        self.assert_headers("/api/services/")

    def test_headers_on_the_whatsapp_redirect(self):
        """The WhatsApp redirect carries the security headers."""
        response = self.client.get("/api/whatsapp/")
        self.assertIn("Permissions-Policy", response.headers)

    def test_csp_mode_header_matches_configuration(self):
        """The CSP header matches the configured mode."""
        response = self.client.get("/")
        csp_only = response.headers.get("Content-Security-Policy-Report-Only")
        csp_block = response.headers.get("Content-Security-Policy")
        mode = os.environ.get("CSP_MODE", "report_only")
        if mode == "report_only":
            if csp_only is None:
                self.fail("Content-Security-Policy-Report-Only is missing")
            self.assertIsNone(csp_block)
            self.assertIn(CSP_TARGET, csp_only)
            self.assertIn("'wasm-unsafe-eval'", csp_only)
            self.assertIn("blob:", csp_only)
            self.assertIn("object-src 'none'", csp_only)
            self.assertIn("frame-ancestors 'none'", csp_only)
        elif mode == "enforce":
            self.assertIsNotNone(csp_block)
            self.assertIsNone(csp_only)
        else:
            self.assertIsNone(csp_only)
            self.assertIsNone(csp_block)

    def test_csp_modes_via_subprocess(self):
        """The report_only and enforce modes load without settings errors."""
        report_only = run_with_env(
            {"CSP_MODE": "report_only"}, ["test", "base.tests.test_settings", "--noinput"]
        )
        enforce = run_with_env({"CSP_MODE": "enforce"}, ["check"])

        self.assertEqual(report_only.returncode, 0, report_only.stderr)
        self.assertEqual(enforce.returncode, 0, enforce.stderr)
        self.assertNotIn("E026", enforce.stdout + enforce.stderr)

    def test_settings_accept_all_csp_modes(self):
        """Every documented CSP_MODE value is accepted."""
        for mode in ("report_only", "enforce", "off"):
            env = {
                "DEBUG": "False",
                "SECRET_KEY": "x" * 50,
                "ALLOWED_HOSTS": "example.com",
                "SITE_URL": "https://example.com",
                "CSP_MODE": mode,
            }
            result = run_with_env(env, ["check"])
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertNotIn("E026", result.stdout + result.stderr, mode)

    def test_invalid_csp_mode_stops_the_start(self):
        """An unknown CSP_MODE fails fast instead of silently disabling CSP."""
        result = run_with_env({"CSP_MODE": "enforcing"}, ["check"])
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("Invalid CSP_MODE", result.stderr)
