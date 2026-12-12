"""Client IP identification and salted hash (RNF-07, RNF-08)."""

import hashlib

from django.test import RequestFactory, SimpleTestCase, override_settings

from base.client_ip import get_client_ip, hash_ip


class GetClientIpTests(SimpleTestCase):
    """get_client_ip: the client IP behind a reverse proxy."""

    def setUp(self):
        """Create the request factory for the header variants."""
        self.factory = RequestFactory()

    def test_uses_the_last_xff_value_appended_by_the_proxy(self):
        """Uses the last X-Forwarded-For value appended by the proxy."""
        request = self.factory.get("/", HTTP_X_FORWARDED_FOR="10.0.0.9, 189.5.100.20")
        self.assertEqual(get_client_ip(request), "189.5.100.20")

    def test_falls_back_to_remote_addr_without_the_header(self):
        """Without X-Forwarded-For, REMOTE_ADDR is the client IP."""
        request = self.factory.get("/", REMOTE_ADDR="201.44.10.2")
        self.assertEqual(get_client_ip(request), "201.44.10.2")

    def test_trims_whitespace(self):
        """Spaces around the forwarded IP are removed."""
        request = self.factory.get("/", HTTP_X_FORWARDED_FOR="10.0.0.9, 189.5.100.20 ")
        self.assertEqual(get_client_ip(request), "189.5.100.20")


@override_settings(IP_HASH_SALT="test-salt")
class HashIpTests(SimpleTestCase):
    """hash_ip: salted SHA-256 of the client IP (RNF-08)."""

    def test_is_a_sha256_hex_digest(self):
        """Is a SHA-256 hex digest."""
        digest = hash_ip("189.5.100.20")
        self.assertEqual(len(digest), 64)
        int(digest, 16)

    def test_salted_and_deterministic(self):
        """The same IP and salt always give the same hash."""
        first = hash_ip("189.5.100.20")
        self.assertEqual(first, hash_ip("189.5.100.20"))
        self.assertNotEqual(first, hash_ip("189.5.100.21"))

    def test_salted_hash_is_not_the_bare_sha256(self):
        """Salted hash is not the bare SHA-256."""
        self.assertNotEqual(
            hash_ip("189.5.100.20"),
            hashlib.sha256(b"189.5.100.20").hexdigest(),
        )
