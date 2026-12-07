"""Client IP identification and salted hash (RNF-07, RNF-08)."""

from django.test import RequestFactory, TestCase, override_settings

from base.client_ip import get_client_ip, hash_ip


class GetClientIpTests(TestCase):
    def setUp(self):
        self.factory = RequestFactory()

    def test_uses_the_last_xff_value_appended_by_the_proxy(self):
        # Traefik appends the real client IP as the LAST value; a forged
        # header can only append values that the proxy overrides.
        request = self.factory.get("/", HTTP_X_FORWARDED_FOR="10.0.0.9, 189.5.100.20")
        self.assertEqual(get_client_ip(request), "189.5.100.20")

    def test_falls_back_to_remote_addr_without_the_header(self):
        request = self.factory.get("/", REMOTE_ADDR="201.44.10.2")
        self.assertEqual(get_client_ip(request), "201.44.10.2")

    def test_trims_whitespace(self):
        request = self.factory.get("/", HTTP_X_FORWARDED_FOR="10.0.0.9, 189.5.100.20 ")
        self.assertEqual(get_client_ip(request), "189.5.100.20")


@override_settings(IP_HASH_SALT="test-salt")
class HashIpTests(TestCase):
    def test_is_a_sha256_hex_digest(self):
        digest = hash_ip("189.5.100.20")
        self.assertEqual(len(digest), 64)
        int(digest, 16)  # raises when not hex

    def test_salted_and_deterministic(self):
        first = hash_ip("189.5.100.20")
        self.assertEqual(first, hash_ip("189.5.100.20"))
        self.assertNotEqual(first, hash_ip("189.5.100.21"))

    def test_salted_hash_is_not_the_bare_sha256(self):
        import hashlib

        self.assertNotEqual(
            hash_ip("189.5.100.20"),
            hashlib.sha256(b"189.5.100.20").hexdigest(),
        )
