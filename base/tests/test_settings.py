"""Settings tests (localization and fail-fast rules)."""

from typing import Any

from django.conf import settings
from django.test import SimpleTestCase
from django.utils.csp import CSP

from core import settings as core_settings
from core.settings import (
    build_csp_policy,
    build_email_settings,
    validate_production_settings,
)


class LocalizationSettingsTests(SimpleTestCase):
    """Localization: pt-BR and America/Sao_Paulo."""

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
    """Required variables are enforced in production."""

    def test_no_missing_variables_when_debug_true(self):
        """Local development (DEBUG) requires no variables."""
        missing = validate_production_settings(
            debug=True,
            secret_key="",
            allowed_hosts=[],
            ip_hash_salt="",
            notification_recipients=[],
            email_host_user="",
            whatsapp_number="",
        )
        self.assertEqual(missing, [])

    def test_complete_production_environment_has_no_missing_variables(self):
        """Complete production environment has no missing variables."""
        missing = validate_production_settings(
            debug=False,
            secret_key="x" * 50,
            allowed_hosts=["example.com.br"],
            ip_hash_salt="salt",
            notification_recipients=["equipe@example.com.br"],
            email_host_user="resend",
            whatsapp_number="5531999999999",
        )
        self.assertEqual(missing, [])

    def test_lists_every_missing_variable_in_production(self):
        """Lists every missing variable in production."""
        missing = validate_production_settings(
            debug=False,
            secret_key="",
            allowed_hosts=[],
            ip_hash_salt="",
            notification_recipients=[],
            email_host_user="",
            whatsapp_number="",
        )
        self.assertEqual(
            missing,
            [
                "SECRET_KEY",
                "ALLOWED_HOSTS",
                "IP_HASH_SALT",
                "WHATSAPP_NUMBER",
                "NOTIFICATION_RECIPIENTS",
            ],
        )

    def test_reports_partially_missing_environment(self):
        """Reports partially missing environment."""
        missing = validate_production_settings(
            debug=False,
            secret_key="x" * 50,
            allowed_hosts=[],
            ip_hash_salt="salt",
            notification_recipients=["equipe@example.com.br"],
            email_host_user="resend",
            whatsapp_number="5531999999999",
        )
        self.assertEqual(missing, ["ALLOWED_HOSTS"])

    def test_email_host_user_can_be_the_notification_recipient(self):
        """An e-mail SMTP user counts as a recipient when the list is empty."""
        missing = validate_production_settings(
            debug=False,
            secret_key="x" * 50,
            allowed_hosts=["example.com.br"],
            ip_hash_salt="salt",
            notification_recipients=[],
            email_host_user="equipe@example.com.br",
            whatsapp_number="5531999999999",
        )
        self.assertEqual(missing, [])

    def test_short_secret_key_is_rejected_in_production(self):
        """A short SECRET_KEY is as unsafe as a missing one."""
        missing = validate_production_settings(
            debug=False,
            secret_key="short",
            allowed_hosts=["example.com.br"],
            ip_hash_salt="salt",
            notification_recipients=["equipe@example.com.br"],
            email_host_user="resend",
            whatsapp_number="5531999999999",
        )
        self.assertEqual(missing, ["SECRET_KEY"])

    def test_wildcard_allowed_hosts_is_rejected_in_production(self):
        """A wildcard Host allowlist defeats Django's Host validation."""
        missing = validate_production_settings(
            debug=False,
            secret_key="x" * 50,
            allowed_hosts=["*"],
            ip_hash_salt="salt",
            notification_recipients=["equipe@example.com.br"],
            email_host_user="resend",
            whatsapp_number="5531999999999",
        )
        self.assertEqual(missing, ["ALLOWED_HOSTS"])


class StatelessSettingsTests(SimpleTestCase):
    """The site runs without a database: in-memory cache, no admin or sessions."""

    def test_no_database_is_configured(self):
        """Only Django's dummy backend, which refuses every query, is configured."""
        self.assertEqual(list(settings.DATABASES), ["default"])
        self.assertEqual(settings.DATABASES["default"]["ENGINE"], "django.db.backends.dummy")

    def test_default_cache_is_in_memory(self):
        """The default cache is the LocMemCache."""
        cache = settings.CACHES["default"]
        self.assertEqual(cache["BACKEND"], "django.core.cache.backends.locmem.LocMemCache")

    def test_no_admin_auth_or_sessions(self):
        """The apps that need a database are not installed."""
        for app in (
            "django.contrib.admin",
            "django.contrib.auth",
            "django.contrib.contenttypes",
            "django.contrib.sessions",
        ):
            self.assertNotIn(app, settings.INSTALLED_APPS)


class ContentSecurityPolicyTests(SimpleTestCase):
    """The production CSP and the development additions (D-18, R-19)."""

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
    """The SMTP settings follow RESEND_API_KEY (D-20)."""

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
