"""Settings tests (RNF-12 localization and RNF-13/RNF-06 fail-fast rules)."""

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from django.test import SimpleTestCase

from core.settings import validate_admin_url, validate_production_settings


class LocalizationSettingsTests(SimpleTestCase):
    def test_language_is_pt_br(self):
        self.assertEqual(settings.LANGUAGE_CODE, "pt-br")

    def test_time_zone_is_sao_paulo(self):
        self.assertEqual(settings.TIME_ZONE, "America/Sao_Paulo")

    def test_use_tz_is_enabled(self):
        self.assertTrue(settings.USE_TZ)


class ValidateProductionSettingsTests(SimpleTestCase):
    def test_no_missing_variables_when_debug_true(self):
        missing = validate_production_settings(
            debug=True, secret_key="", database_url="", allowed_hosts=[]
        )
        self.assertEqual(missing, [])

    def test_complete_production_environment_has_no_missing_variables(self):
        missing = validate_production_settings(
            debug=False,
            secret_key="x" * 50,
            database_url="postgres://engendrar:pw@db:5432/engendrar",
            allowed_hosts=["example.com.br"],
        )
        self.assertEqual(missing, [])

    def test_lists_every_missing_variable_in_production(self):
        missing = validate_production_settings(
            debug=False, secret_key="", database_url="", allowed_hosts=[]
        )
        self.assertEqual(missing, ["SECRET_KEY", "DATABASE_URL", "ALLOWED_HOSTS"])

    def test_reports_partially_missing_environment(self):
        missing = validate_production_settings(
            debug=False, secret_key="x" * 50, database_url="", allowed_hosts=[]
        )
        self.assertEqual(missing, ["DATABASE_URL", "ALLOWED_HOSTS"])


class ValidateAdminUrlTests(SimpleTestCase):
    def test_accepts_non_default_path(self):
        self.assertEqual(validate_admin_url("engendrar-admin/"), "engendrar-admin/")

    def test_rejects_default_admin_path(self):
        with self.assertRaises(ImproperlyConfigured):
            validate_admin_url("admin/")

    def test_rejects_empty_path(self):
        with self.assertRaises(ImproperlyConfigured):
            validate_admin_url("")

    def test_rejects_path_without_trailing_slash(self):
        with self.assertRaises(ImproperlyConfigured):
            validate_admin_url("engendrar-admin")

    def test_rejects_invalid_characters(self):
        with self.assertRaises(ImproperlyConfigured):
            validate_admin_url("admin.<script>/")


class CacheSettingsTests(SimpleTestCase):
    def test_default_cache_is_database_cache(self):
        cache = settings.CACHES["default"]
        self.assertEqual(cache["BACKEND"], "django.core.cache.backends.db.DatabaseCache")
        self.assertEqual(cache["LOCATION"], "django_cache_table")
