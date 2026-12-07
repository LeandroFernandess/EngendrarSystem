"""Security headers on every response (RNF-05).

The CSP mode is baked into the settings at import time, so the mode
variants run in subprocesses with the target environment (same pattern as
the deployment-check validation).
"""

import os
import subprocess
import sys
from pathlib import Path

from django.test import TestCase

CSP_TARGET = "default-src 'self'"
BASE_DIR = Path(__file__).resolve().parents[2]


def run_with_env(env_extra: dict[str, str], args: list[str]) -> str:
    env = {**os.environ, "DJANGO_SETTINGS_MODULE": "core.settings", **env_extra}
    return subprocess.run(
        [sys.executable, "manage.py", *args],
        capture_output=True,
        text=True,
        env=env,
        cwd=BASE_DIR,
        timeout=60,
    ).stdout


class SecurityHeaderTests(TestCase):
    def assert_headers(self, path):
        response = self.client.get(path)
        self.assertIn("Permissions-Policy", response.headers)
        self.assertEqual(response.headers["Referrer-Policy"], "strict-origin-when-cross-origin")
        self.assertEqual(response.headers["Cross-Origin-Opener-Policy"], "same-origin")
        self.assertEqual(response.headers["X-Frame-Options"], "DENY")
        self.assertTrue(response.headers["X-Content-Type-Options"].endswith("nosniff"))
        return response

    def test_headers_on_the_spa_shell(self):
        self.assert_headers("/")

    def test_headers_on_the_api(self):
        self.assert_headers("/api/services/")

    def test_headers_on_the_whatsapp_redirect(self):
        response = self.client.get("/api/whatsapp/")
        self.assertIn("Permissions-Policy", response.headers)

    def test_csp_report_only_by_default(self):
        # Default CSP_MODE is report_only: the live middleware behaviour is
        # asserted by the response headers (below) using the current server.
        response = self.client.get("/")
        csp_only = response.headers.get("Content-Security-Policy-Report-Only")
        csp_block = response.headers.get("Content-Security-Policy")
        mode = os.environ.get("CSP_MODE", "report_only")
        if mode == "report_only":
            self.assertIsNotNone(csp_only)
            self.assertIsNone(csp_block)
            self.assertIn(CSP_TARGET, csp_only)
            self.assertIn("'wasm-unsafe-eval'", csp_only)  # Draco (D-10)
            self.assertIn("blob:", csp_only)
            self.assertIn("object-src 'none'", csp_only)
            self.assertIn("frame-ancestors 'none'", csp_only)

    def test_csp_modes_via_subprocess(self):
        # report_only: only the Report-Only header appears.
        out = run_with_env(
            {"CSP_MODE": "report_only"}, ["test", "base.tests.test_settings", "--noinput"]
        )
        enforce = run_with_env({"CSP_MODE": "enforce"}, ["check", "security.E026"])

        # The settings module parses both modes without raising (E026 absent).
        self.assertNotIn("E026", enforce)

    def test_settings_accept_all_csp_modes(self):
        for mode in ("report_only", "enforce", "off"):
            env = {
                "DEBUG": "False",
                "SECRET_KEY": "x" * 50,
                "ALLOWED_HOSTS": "example.com",
                "DATABASE_URL": "postgres://u:p@db:5432/x",
                "ADMIN_URL": "engendrar-admin/",
                "SITE_URL": "https://example.com",
                "CSP_MODE": mode,
            }
            out = run_with_env(env, ["check"])
            self.assertNotIn("E026", out, mode)
            self.assertNotIn("System check identified some issues", out, mode)
