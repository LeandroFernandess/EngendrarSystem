"""Settings tests (RNF-12 localization and RNF-13/RNF-06 fail-fast rules)."""

from typing import Any

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from django.test import SimpleTestCase
from django.utils.csp import CSP

from core import settings as core_settings
from core.settings import (
    build_csp_policy,
    build_email_settings,
    validate_admin_url,
    validate_production_settings,
)


class LocalizationSettingsTests(SimpleTestCase):
    """Localization: pt-BR and America/Sao_Paulo (RNF-12)."""

    def test_language_is_pt_br(self):
        """LANGUAGE_CODE is pt-br."""
        self.assertEqual(settings.LANGUAGE_CODE, "pt-br")

    def test_time_zone_is_sao_paulo(self):
        """TIME_ZONE is America/Sao_Paulo."""
        self.assertEqual(settings.TIME_ZONE, "America/Sao_Paulo")

    def test_use_tz_is_enabled(self):
        """Datetimes are timezone-aware (USE_TZ)."""
        self.assertTrue(settings.USE_TZ)


class ValidateProductionSettingsTests(SimpleTestCase):
    """Required variables are enforced in production (RNF-13)."""

    def test_no_missing_variables_when_debug_true(self):
        """Local development (DEBUG) requires no variables."""
        missing = validate_production_settings(
            debug=True, secret_key="", database_url="", allowed_hosts=[]
        )
        self.assertEqual(missing, [])

    def test_complete_production_environment_has_no_missing_variables(self):
        """Complete production environment has no missing variables."""
        missing = validate_production_settings(
            debug=False,
            secret_key="x" * 50,
            database_url="postgres://engendrar:pw@db:5432/engendrar",
            allowed_hosts=["example.com.br"],
        )
        self.assertEqual(missing, [])

    def test_lists_every_missing_variable_in_production(self):
        """Lists every missing variable in production."""
        missing = validate_production_settings(
            debug=False, secret_key="", database_url="", allowed_hosts=[]
        )
        self.assertEqual(missing, ["SECRET_KEY", "DATABASE_URL", "ALLOWED_HOSTS"])

    def test_reports_partially_missing_environment(self):
        """Reports partially missing environment."""
        missing = validate_production_settings(
            debug=False, secret_key="x" * 50, database_url="", allowed_hosts=[]
        )
        self.assertEqual(missing, ["DATABASE_URL", "ALLOWED_HOSTS"])


class ValidateAdminUrlTests(SimpleTestCase):
    """ADMIN_URL must be a non-default path ending with a slash (RNF-06)."""

    def test_accepts_non_default_path(self):
        """A custom admin path is accepted."""
        self.assertEqual(validate_admin_url("engendrar-admin/"), "engendrar-admin/")

    def test_rejects_default_admin_path(self):
        """The default admin/ path is rejected."""
        with self.assertRaises(ImproperlyConfigured):
            validate_admin_url("admin/")

    def test_rejects_empty_path(self):
        """An empty admin path is rejected."""
        with self.assertRaises(ImproperlyConfigured):
            validate_admin_url("")

    def test_rejects_path_without_trailing_slash(self):
        """Rejects path without trailing slash."""
        with self.assertRaises(ImproperlyConfigured):
            validate_admin_url("engendrar-admin")

    def test_rejects_invalid_characters(self):
        """Characters outside the URL-safe set are rejected."""
        with self.assertRaises(ImproperlyConfigured):
            validate_admin_url("admin.<script>/")


class CacheSettingsTests(SimpleTestCase):
    """The cache shared by the app replicas (D-07)."""

    def test_default_cache_is_database_cache(self):
        """The default cache is the DatabaseCache."""
        cache = settings.CACHES["default"]
        self.assertEqual(cache["BACKEND"], "django.core.cache.backends.db.DatabaseCache")
        self.assertEqual(cache["LOCATION"], "django_cache_table")


class ContentSecurityPolicyTests(SimpleTestCase):
    """The production CSP and the development additions (RNF-05, D-18, R-19)."""

    def test_production_policy_has_no_development_sources(self):
        """Without the Vite dev server the policy is the strict production one."""
        policy = build_csp_policy(None)
        self.assertEqual(policy["script-src"], ["'self'", "'wasm-unsafe-eval'"])
        self.assertEqual(policy["style-src"], ["'self'"])
        self.assertEqual(policy["connect-src"], ["'self'", "blob:"])
        flat = " ".join(" ".join(values) for values in policy.values())
        self.assertNotIn("5173", flat)
        self.assertNotIn("NONCE", flat)
        self.assertNotIn("unsafe-inline", flat)

    def test_development_policy_adds_the_vite_origin_socket_and_nonce(self):
        """The dev server origin, its websocket and the nonce are allowed."""
        policy = build_csp_policy("http://localhost:5173/")
        self.assertIn("http://localhost:5173", policy["script-src"])
        self.assertIn("http://localhost:5173", policy["style-src"])
        self.assertIn("http://localhost:5173", policy["img-src"])
        self.assertIn("http://localhost:5173", policy["font-src"])
        self.assertIn("http://localhost:5173", policy["connect-src"])
        self.assertIn("ws://localhost:5173", policy["connect-src"])
        self.assertIn(CSP.NONCE, policy["script-src"])
        self.assertIn(CSP.NONCE, policy["style-src"])

    def test_development_policy_never_allows_unsafe_inline(self):
        """The dev policy stays strict: no 'unsafe-inline' anywhere."""
        policy = build_csp_policy("http://localhost:5173")
        for values in policy.values():
            self.assertNotIn("'unsafe-inline'", values)

    def test_secure_dev_server_uses_a_secure_websocket(self):
        """An https dev server is paired with wss."""
        policy = build_csp_policy("https://dev.example.com")
        self.assertIn("wss://dev.example.com", policy["connect-src"])

    def test_development_does_not_change_the_other_directives(self):
        """Directives the dev server does not need are untouched."""
        production = build_csp_policy(None)
        development = build_csp_policy("http://localhost:5173")
        untouched = ("default-src", "object-src", "base-uri", "form-action", "frame-ancestors")
        for directive in untouched:
            self.assertEqual(development[directive], production[directive])

    def test_the_live_policy_is_the_production_one_when_debug_is_off(self):
        """Settings only add the dev sources with DEBUG and VITE_DEV_MODE (R-19)."""
        if core_settings.DEBUG and core_settings.VITE_DEV_MODE:
            self.skipTest("development environment")
        self.assertEqual(core_settings.CSP_POLICY, build_csp_policy(None))

    def test_the_live_policy_has_the_dev_sources_in_development(self):
        """With DEBUG and VITE_DEV_MODE the live policy carries the dev sources."""
        if not (core_settings.DEBUG and core_settings.VITE_DEV_MODE):
            self.skipTest("production environment")
        self.assertIn(CSP.NONCE, core_settings.CSP_POLICY["script-src"])


class BuildEmailSettingsTests(SimpleTestCase):
    """The SMTP settings follow RESEND_API_KEY (RF-11, D-20)."""

    @staticmethod
    def build(key: str, *, port: int = 587, use_tls: bool = True) -> dict[str, Any]:
        """Build the settings for a Gmail environment and the given key."""
        return build_email_settings(
            key,
            host="smtp.gmail.com",
            port=port,
            user="equipe@gmail.com",
            password="senha-de-app",
            use_tls=use_tls,
        )

    def test_resend_key_selects_the_resend_smtp(self):
        """With the key, the host, port, TLS, user and password are the Resend's."""
        result = self.build("re_chave")
        self.assertEqual(
            result,
            {
                "EMAIL_HOST": "smtp.resend.com",
                "EMAIL_PORT": 587,
                "EMAIL_USE_TLS": True,
                "EMAIL_HOST_USER": "resend",
                "EMAIL_HOST_PASSWORD": "re_chave",
            },
        )

    def test_resend_key_overrides_a_different_environment(self):
        """The environment EMAIL_* are ignored when the key is present."""
        result = self.build("re_chave", port=25, use_tls=False)
        self.assertEqual(result["EMAIL_PORT"], 587)
        self.assertTrue(result["EMAIL_USE_TLS"])

    def test_blank_key_keeps_the_environment_values(self):
        """Without the key, the environment EMAIL_* stay as they are."""
        result = self.build("")
        self.assertEqual(
            result,
            {
                "EMAIL_HOST": "smtp.gmail.com",
                "EMAIL_PORT": 587,
                "EMAIL_USE_TLS": True,
                "EMAIL_HOST_USER": "equipe@gmail.com",
                "EMAIL_HOST_PASSWORD": "senha-de-app",
            },
        )

    def test_whitespace_only_key_counts_as_blank(self):
        """A key with only spaces does not switch the provider."""
        result = self.build("   ")
        self.assertEqual(result["EMAIL_HOST"], "smtp.gmail.com")

    def test_key_is_stripped(self):
        """Spaces around the key (a pasted value) are dropped."""
        result = self.build(" re_chave\n")
        self.assertEqual(result["EMAIL_HOST_PASSWORD"], "re_chave")
