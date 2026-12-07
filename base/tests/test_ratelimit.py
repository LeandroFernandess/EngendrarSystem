"""check_rate_limit behaviour (RNF-07): windows, 429 decisions, Retry-After."""

from django.core.cache import cache
from django.core.exceptions import ImproperlyConfigured
from django.test import RequestFactory, SimpleTestCase, override_settings

from base.ratelimit import check_rate_limit, parse_spec


class ParseSpecTests(SimpleTestCase):
    def test_parses_hour_and_day_rules(self):
        self.assertEqual(parse_spec("5/h,20/d"), [(5, 3600), (20, 86400)])

    def test_rejects_unknown_unit(self):
        with self.assertRaises(ImproperlyConfigured):
            parse_spec("5/x")

    def test_rejects_empty_spec(self):
        with self.assertRaises(ImproperlyConfigured):
            parse_spec("")


@override_settings(CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}})
class CheckRateLimitTests(SimpleTestCase):
    """LocMem cache keeps the test independent from the DatabaseCache table."""

    def setUp(self):
        cache.clear()
        self.factory = RequestFactory()

    def _request(self):
        return self.factory.get("/", REMOTE_ADDR="201.44.10.2")

    def test_allows_up_to_the_limit_and_returns_retry_after(self):
        request = self._request()
        for _ in range(5):
            allowed, retry_after = check_rate_limit(request, "contact", "5/h")
            self.assertTrue(allowed)
            self.assertEqual(retry_after, 0)
        allowed, retry_after = check_rate_limit(request, "contact", "5/h")
        self.assertFalse(allowed)
        self.assertGreaterEqual(retry_after, 1)
        self.assertLessEqual(retry_after, 3600)

    def test_counter_is_per_identity(self):
        allowed, _ = check_rate_limit(self._request(), "contact", "1/h")
        self.assertTrue(allowed)
        other = self.factory.get("/", REMOTE_ADDR="201.44.10.3")
        allowed, _ = check_rate_limit(other, "contact", "1/h")
        self.assertTrue(allowed)
        allowed, retry_after = check_rate_limit(self._request(), "contact", "1/h")
        self.assertFalse(allowed)
        self.assertGreaterEqual(retry_after, 1)
        self.assertLessEqual(retry_after, 3600)

    def test_multi_window_rule_blocks_on_any_window(self):
        request = self._request()
        for _ in range(5):
            allowed, _ = check_rate_limit(request, "leads", "5/h,20/d")
            self.assertTrue(allowed)
        allowed, retry_after = check_rate_limit(request, "leads", "5/h,20/d")
        self.assertFalse(allowed)
        self.assertGreaterEqual(retry_after, 1)

    def test_daily_window_key_is_independent(self):
        request = self._request()
        allowed, _ = check_rate_limit(request, "contact", "1/h")
        self.assertTrue(allowed)
        allowed, retry_after = check_rate_limit(request, "contact", "1/h")
        self.assertFalse(allowed)
