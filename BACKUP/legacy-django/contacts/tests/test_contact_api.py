"""POST /api/contact/ behaviour — every acceptance criterion."""

import json
from collections.abc import Mapping
from unittest import mock

from django.conf import settings
from django.core import mail
from django.core.cache import cache
from django.test import Client, SimpleTestCase, override_settings

from base.tests.helpers import html_alternative

VALID = {
    "company": "Metalúrgica São Paulo Ltda",
    "phone": "(31) 9 1234-1234",
    "email": "contato@metalurgica.com.br",
    "message": "Preciso de um projeto mecânico para linha de paletização.",
}


class ContactApiBase(SimpleTestCase):
    """Client with CSRF checks and helpers to post contacts."""

    def setUp(self):
        """Create a CSRF-enforcing client and clear the rate-limit cache."""
        cache.clear()
        self.client = Client(enforce_csrf_checks=True)
        self.client.defaults["HTTP_X_FORWARDED_FOR"] = "201.44.10.2"

    def csrf_token(self) -> str:
        """Fetch the CSRF cookie the SPA would get."""
        response = self.client.get("/api/csrf/")
        self.assertEqual(response.status_code, 204)
        return self.client.cookies["csrftoken"].value

    def test_csrf_endpoint_is_not_cacheable(self):
        """The CSRF bootstrap response is never cached by a shared proxy."""
        response = self.client.get("/api/csrf/")
        self.assertIn("no-store", response.headers["Cache-Control"])

    def post_contact(self, payload: Mapping[str, object], token: bool = True):
        """Post a contact as the SPA does (JSON, CSRF header)."""
        headers = {"Content-Type": "application/json"}
        if token:
            headers["X-CSRFToken"] = self.csrf_token()
        return self.client.post(
            "/api/contact/",
            data=json.dumps(payload),
            content_type="application/json",
            headers=headers,
        )


class ContactApiTests(ContactApiBase):
    """POST /api/contact/: every acceptance criterion."""

    def test_valid_contact_returns_201_and_sends_the_email(self):
        """A valid contact returns 201 and goes to the team by e-mail."""
        response = self.post_contact(VALID)
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["ok"], True)
        self.assertEqual(response.json()["message"], "Mensagem enviada. Responderemos em breve.")
        self.assertEqual(len(mail.outbox), 1)
        email = mail.outbox[0]
        self.assertEqual(email.subject, f"Novo contato — {VALID['company']}")
        self.assertEqual(email.from_email, settings.DEFAULT_FROM_EMAIL)
        self.assertEqual(email.reply_to, [VALID["email"]])
        self.assertIn(VALID["company"], email.body)
        self.assertIn("<table", html_alternative(email))

    def test_email_failure_returns_503(self):
        """When the provider fails the visitor gets 503 and can send again."""
        with mock.patch(
            "django.core.mail.EmailMultiAlternatives.send", side_effect=OSError("smtp down")
        ):
            response = self.post_contact(VALID)
        self.assertEqual(response.status_code, 503)
        self.assertIn("Não conseguimos enviar", response.json()["error"])

    def test_short_phone_is_rejected_with_field_error(self):
        """A phone with too few digits gets a field error."""
        payload = {**VALID, "phone": "(31) 9123-123"}
        response = self.post_contact(payload)
        self.assertEqual(response.status_code, 400)
        self.assertIn("phone", response.json()["fields"])
        self.assertEqual(len(mail.outbox), 0)

    def test_disposable_email_is_rejected(self):
        """Disposable email is rejected."""
        payload = {**VALID, "email": "teste@mailinator.com"}
        response = self.post_contact(payload)
        self.assertEqual(response.status_code, 400)
        self.assertIn("email", response.json()["fields"])
        self.assertEqual(len(mail.outbox), 0)

    def test_domain_equal_to_local_is_rejected(self):
        """A domain equal to the local part is rejected."""
        payload = {**VALID, "email": "fabricio@fabricio.com"}
        response = self.post_contact(payload)
        self.assertEqual(response.status_code, 400)
        self.assertIn("email", response.json()["fields"])

    def test_company_with_control_chars_is_rejected(self):
        """Company with control chars is rejected."""
        payload = {**VALID, "company": "Metal\x00úrgica"}
        response = self.post_contact(payload)
        self.assertEqual(response.status_code, 400)
        self.assertIn("company", response.json()["fields"])

    def test_message_bounds(self):
        """The message must have between 5 and 500 characters."""
        for bad in ("abc", "x" * 501):
            response = self.post_contact({**VALID, "message": bad})
            self.assertEqual(response.status_code, 400)
            self.assertIn("message", response.json()["fields"])
        self.assertEqual(len(mail.outbox), 0)

    def test_honeypot_returns_identical_success_without_sending(self):
        """Honeypot returns identical success without sending anything."""
        response = self.post_contact({**VALID, "website": "http://spam.example"})
        self.assertEqual(response.status_code, 201)
        self.assertEqual(
            response.json(),
            {"ok": True, "message": "Mensagem enviada. Responderemos em breve."},
        )
        self.assertEqual(len(mail.outbox), 0)

    def test_missing_csrf_returns_403_without_sending(self):
        """Missing CSRF returns 403 without sending anything."""
        response = self.post_contact(VALID, token=False)
        self.assertEqual(response.status_code, 403)
        self.assertEqual(len(mail.outbox), 0)

    def test_wrong_method_returns_405(self):
        """Wrong method returns 405."""
        self.client = Client()
        response = self.client.get("/api/contact/")
        self.assertEqual(response.status_code, 405)
        self.assertEqual(response["Allow"], "POST")

    def test_body_above_16kib_returns_413(self):
        """A body above 16 KiB returns 413."""
        self.client = Client()
        assert self.client.get("/api/csrf/").status_code == 204
        token = self.client.cookies["csrftoken"].value
        raw = json.dumps(VALID).encode("utf-8") + b" " * (16 * 1024)
        response = self.client.post(
            "/api/contact/",
            data=raw,
            content_type="application/json",
            headers={"X-CSRFToken": token},
        )
        self.assertEqual(response.status_code, 413)

    def test_wrong_content_type_returns_415(self):
        """Wrong content type returns 415."""
        self.client = Client()
        self.client.get("/api/csrf/")
        token = self.client.cookies["csrftoken"].value
        response = self.client.post(
            "/api/contact/",
            data=json.dumps(VALID),
            content_type="application/xml",
            headers={"X-CSRFToken": token},
        )
        self.assertEqual(response.status_code, 415)

    @override_settings(
        DEBUG=False,
        ALLOW_NON_DELIVERING_BACKEND=False,
        EMAIL_BACKEND="django.core.mail.backends.console.EmailBackend",
    )
    def test_production_does_not_report_success_with_a_non_delivering_backend(self):
        """A non-delivering backend in production returns 503, not a false 201."""
        response = self.post_contact(VALID)
        self.assertEqual(response.status_code, 503)

    @override_settings(RATE_LIMIT_CONTACT="1/h")
    def test_honeypot_submissions_count_toward_the_rate_limit(self):
        """The honeypot cannot bypass the rate-limit window."""
        payload = {**VALID, "website": "http://spam.example"}
        self.assertEqual(self.post_contact(payload).status_code, 201)
        self.assertEqual(self.post_contact(payload).status_code, 429)

    @override_settings(RATE_LIMIT_CONTACT="5/h")
    def test_rate_limit_returns_429_with_retry_after(self):
        """Rate limit returns 429 with retry after."""
        for _ in range(5):
            self.assertEqual(self.post_contact(VALID).status_code, 201)
        response = self.post_contact(VALID)
        self.assertEqual(response.status_code, 429)
        self.assertIn("Retry-After", response.headers)
