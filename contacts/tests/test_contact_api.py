"""POST /api/contact/ behaviour — every RF-08 acceptance criterion (RNF-05, RNF-07)."""

import json

from django.core import mail
from django.core.cache import cache
from django.test import Client, TestCase, override_settings

from contacts.models import ContactMessage

VALID = {
    "company": "Metalúrgica São Paulo Ltda",
    "phone": "(31) 9 1234-1234",
    "email": "contato@metalurgica.com.br",
    "message": "Preciso de um projeto mecânico para linha de paletização.",
}


class ContactApiBase(TestCase):
    def setUp(self):
        cache.clear()
        # enforce_csrf_checks must be set at construction time to be honored.
        self.client = Client(enforce_csrf_checks=True)
        self.client.defaults["HTTP_X_FORWARDED_FOR"] = "201.44.10.2"

    def csrf_token(self) -> str:
        response = self.client.get("/api/csrf/")
        self.assertEqual(response.status_code, 204)
        return self.client.cookies["csrftoken"].value

    def post_contact(self, payload, token=True):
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
    def test_valid_contact_returns_201_and_creates_record(self):
        response = self.post_contact(VALID)
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["ok"], True)
        self.assertEqual(response.json()["message"], "Mensagem enviada. Responderemos em breve.")
        message = ContactMessage.objects.get()
        self.assertEqual(message.company, VALID["company"])
        self.assertEqual(message.phone, "31912341234")
        self.assertEqual(message.email, VALID["email"])
        self.assertEqual(message.source_ip_hash, ContactMessage.objects.get().source_ip_hash)
        self.assertEqual(len(message.source_ip_hash), 64)

    def test_short_phone_is_rejected_with_field_error(self):
        payload = {**VALID, "phone": "(31) 9123-123"}
        response = self.post_contact(payload)
        self.assertEqual(response.status_code, 400)
        self.assertIn("phone", response.json()["fields"])
        self.assertEqual(ContactMessage.objects.count(), 0)

    def test_disposable_email_is_rejected(self):
        payload = {**VALID, "email": "teste@mailinator.com"}
        response = self.post_contact(payload)
        self.assertEqual(response.status_code, 400)
        self.assertIn("email", response.json()["fields"])
        self.assertEqual(ContactMessage.objects.count(), 0)

    def test_domain_equal_to_local_is_rejected(self):
        payload = {**VALID, "email": "fabricio@fabricio.com"}
        response = self.post_contact(payload)
        self.assertEqual(response.status_code, 400)
        self.assertIn("email", response.json()["fields"])

    def test_company_with_control_chars_is_rejected(self):
        payload = {**VALID, "company": "Metal\x00úrgica"}
        response = self.post_contact(payload)
        self.assertEqual(response.status_code, 400)
        self.assertIn("company", response.json()["fields"])

    def test_message_bounds(self):
        for bad in ("abc", "x" * 501):
            response = self.post_contact({**VALID, "message": bad})
            self.assertEqual(response.status_code, 400)
            self.assertIn("message", response.json()["fields"])
        self.assertEqual(ContactMessage.objects.count(), 0)

    def test_honeypot_returns_identical_success_without_recording(self):
        response = self.post_contact({**VALID, "website": "http://spam.example"})
        self.assertEqual(response.status_code, 201)
        self.assertEqual(
            response.json(),
            {"ok": True, "message": "Mensagem enviada. Responderemos em breve."},
        )
        self.assertEqual(ContactMessage.objects.count(), 0)
        self.assertEqual(len(mail.outbox), 0)

    def test_missing_csrf_returns_403_without_recording(self):
        response = self.post_contact(VALID, token=False)
        self.assertEqual(response.status_code, 403)
        self.assertEqual(ContactMessage.objects.count(), 0)

    def test_wrong_method_returns_405(self):
        self.client = Client()
        response = self.client.get("/api/contact/")
        self.assertEqual(response.status_code, 405)
        self.assertEqual(response["Allow"], "POST")

    def test_body_above_16kib_returns_413(self):
        self.client = Client()  # no enforce_csrf_checks; CSRF runs before the view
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
        # The CSRF check runs before the view: send a valid token to reach 415.
        self.client = Client()  # no enforce_csrf_checks
        token = self.client.get("/api/csrf/").status_code and self.client.cookies["csrftoken"].value
        response = self.client.post(
            "/api/contact/",
            data=json.dumps(VALID),
            content_type="application/xml",
            headers={"X-CSRFToken": token},
        )
        self.assertEqual(response.status_code, 415)

    def test_rate_limit_returns_429_with_retry_after(self):
        for _ in range(5):
            self.assertEqual(self.post_contact(VALID).status_code, 201)
        response = self.post_contact(VALID)
        self.assertEqual(response.status_code, 429)
        self.assertIn("Retry-After", response.headers)

    @override_settings(
        CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
    )
    def test_rate_limit_with_locmem_cache(self):
        for _ in range(5):
            self.assertEqual(self.post_contact(VALID).status_code, 201)
        self.assertEqual(self.post_contact(VALID).status_code, 429)


class ContactNotificationTests(ContactApiBase):
    def test_message_is_persisted_before_the_email_is_sent(self):
        with self.captureOnCommitCallbacks(execute=True):
            response = self.post_contact(VALID)
        self.assertEqual(response.status_code, 201)
        message = ContactMessage.objects.get()
        self.assertIsNotNone(message.notified_at)
        self.assertEqual(len(mail.outbox), 1)
        email = mail.outbox[0]
        self.assertEqual(email.subject, f"Novo contato — {VALID['company']}")
        self.assertEqual(
            email.from_email,
            "Engendrar Soluções Mecânicas <engendrarsolucoesmecanicas@gmail.com>",
        )
        self.assertEqual(email.reply_to, [VALID["email"]])
        self.assertIn(VALID["company"], email.body)
        html_body = email.alternatives[0][0]
        self.assertIn("<table", html_body)
