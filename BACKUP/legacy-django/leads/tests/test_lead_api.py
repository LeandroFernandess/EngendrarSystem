"""POST /api/leads/ — every acceptance criterion."""

import json
from collections.abc import Mapping
from unittest import mock

from django.conf import settings
from django.core import mail
from django.core.cache import cache
from django.test import Client, SimpleTestCase, override_settings

VALID = {
    "cnpj": "11.222.333/0001-81",
    "legal_name": "Metalúrgica São Paulo Ltda",
    "trade_name": "MetalSP",
    "contact_name": "Ana Ferreira",
    "job_title": "Gerente de compras",
    "email": "compras@metalurgica.com.br",
    "phone": "(31) 9 1234-1234",
    "city": "Contagem",
    "state": "MG",
    "segment": "metalworking",
    "services": ["mechanical_design", "modeling_detailing"],
    "demand_type": "recurring",
    "desired_deadline": "days_30",
    "description": (
        "Precisamos de apoio em projetos mecânicos para a linha de montagem com recorrência mensal."
    ),
    "referral_source": "google",
    "privacy_consent": True,
}


class LeadApiBase(SimpleTestCase):
    """Client with CSRF checks and helpers to post leads."""

    def setUp(self):
        """Create a CSRF-enforcing client; clear the rate-limit cache."""
        cache.clear()
        self.client = Client(enforce_csrf_checks=True)
        self.client.defaults["HTTP_X_FORWARDED_FOR"] = "201.44.10.2"

    def csrf_token(self) -> str:
        """Fetch the CSRF cookie the SPA would get."""
        response = self.client.get("/api/csrf/")
        self.assertEqual(response.status_code, 204)
        return self.client.cookies["csrftoken"].value

    def post_lead(self, payload: Mapping[str, object], token: bool = True):
        """Post a lead as the SPA does (JSON, CSRF header)."""
        headers = {"Content-Type": "application/json"}
        if token:
            headers["X-CSRFToken"] = self.csrf_token()
        return self.client.post(
            "/api/leads/",
            data=json.dumps(payload),
            content_type="application/json",
            headers=headers,
        )


class LeadApiTests(LeadApiBase):
    """POST /api/leads/: every acceptance criterion."""

    def test_valid_lead_with_numeric_cnpj_is_emailed(self):
        """A valid lead with a numeric CNPJ goes to the team by e-mail."""
        response = self.post_lead(VALID)
        self.assertEqual(response.status_code, 201)
        self.assertEqual(
            response.json()["message"],
            "Recebemos sua solicitação e agradecemos o contato. "
            "Retornaremos em breve no seu e-mail ou WhatsApp.",
        )
        self.assertEqual(len(mail.outbox), 1)
        body = mail.outbox[0].body
        self.assertIn("11.222.333/0001-81", body)
        self.assertIn("Desenvolvimento de projetos mecânicos, máquinas e dispositivos", body)
        self.assertIn("Modelagem 3D e detalhamento técnico para fabricação", body)
        self.assertIn(f"versão {settings.PRIVACY_POLICY_VERSION}", body)

    def test_valid_alphanumeric_cnpj_is_sent_normalized(self):
        """A valid alphanumeric CNPJ is accepted and shown with the mask."""
        response = self.post_lead({**VALID, "cnpj": "12.ABC.345/01DE-35"})
        self.assertEqual(response.status_code, 201)
        self.assertIn("12.ABC.345/01DE-35", mail.outbox[0].body)

    def test_wrong_check_digit_is_rejected(self):
        """Wrong check digit is rejected."""
        response = self.post_lead({**VALID, "cnpj": "11.222.333/0001-82"})
        self.assertEqual(response.status_code, 400)
        self.assertIn("cnpj", response.json()["fields"])
        self.assertEqual(len(mail.outbox), 0)

    def test_all_same_characters_is_rejected(self):
        """All same characters is rejected."""
        response = self.post_lead({**VALID, "cnpj": "00000000000000"})
        self.assertEqual(response.status_code, 400)
        self.assertIn("cnpj", response.json()["fields"])

    def test_segment_other_requires_segment_other(self):
        """The Outro segment requires its description."""
        response = self.post_lead({**VALID, "segment": "other"})
        self.assertEqual(response.status_code, 400)
        self.assertIn("segment_other", response.json()["fields"])

    def test_empty_services_is_rejected(self):
        """At least one service is required."""
        response = self.post_lead({**VALID, "services": []})
        self.assertEqual(response.status_code, 400)
        self.assertIn("services", response.json()["fields"])

    def test_missing_consent_is_rejected(self):
        """Missing consent is rejected."""
        response = self.post_lead({**VALID, "privacy_consent": False})
        self.assertEqual(response.status_code, 400)
        self.assertIn("privacy_consent", response.json()["fields"])
        self.assertEqual(len(mail.outbox), 0)

    def test_free_email_provider_is_accepted(self):
        """Free email provider is accepted."""
        response = self.post_lead({**VALID, "email": "responsavel@gmail.com"})
        self.assertEqual(response.status_code, 201)

    def test_cell_phone_rules(self):
        """Area code and mobile rules of the phone field."""
        response = self.post_lead({**VALID, "phone": "(31) 1234-12345"})
        self.assertEqual(response.status_code, 400)
        self.assertIn("phone", response.json()["fields"])
        response = self.post_lead({**VALID, "phone": "(01) 9 1234-1234"})
        self.assertEqual(response.status_code, 400)

    def test_description_bounds(self):
        """The description must have between 20 and 2000 characters."""
        response = self.post_lead({**VALID, "description": "curta"})
        self.assertEqual(response.status_code, 400)
        self.assertIn("description", response.json()["fields"])

    def test_honeypot_returns_success_without_sending(self):
        """Honeypot returns success without sending anything."""
        response = self.post_lead({**VALID, "website": "http://spam.example"})
        self.assertEqual(response.status_code, 201)
        self.assertEqual(len(mail.outbox), 0)

    def test_email_failure_returns_503(self):
        """When the provider fails the visitor gets 503 and can send again."""
        with mock.patch(
            "django.core.mail.EmailMultiAlternatives.send", side_effect=OSError("smtp down")
        ):
            response = self.post_lead(VALID)
        self.assertEqual(response.status_code, 503)
        self.assertIn("Não conseguimos enviar", response.json()["error"])

    def test_missing_csrf_returns_403(self):
        """Missing CSRF returns 403."""
        response = self.post_lead(VALID, token=False)
        self.assertEqual(response.status_code, 403)
        self.assertEqual(len(mail.outbox), 0)

    def test_wrong_method_returns_405(self):
        """Wrong method returns 405."""
        self.client = Client()
        response = self.client.get("/api/leads/")
        self.assertEqual(response.status_code, 405)
        self.assertEqual(response["Allow"], "POST")

    def test_wrong_content_type_returns_415(self):
        """Wrong content type returns 415."""
        self.client = Client()
        assert self.client.get("/api/csrf/").status_code == 204
        token = self.client.cookies["csrftoken"].value
        response = self.client.post(
            "/api/leads/",
            data=json.dumps(VALID),
            content_type="application/xml",
            headers={"X-CSRFToken": token},
        )
        self.assertEqual(response.status_code, 415)

    def test_body_above_16kib_returns_413(self):
        """A body above 16 KiB returns 413."""
        self.client = Client()
        assert self.client.get("/api/csrf/").status_code == 204
        token = self.client.cookies["csrftoken"].value
        raw = json.dumps(VALID).encode("utf-8") + b" " * (16 * 1024)
        response = self.client.post(
            "/api/leads/",
            data=raw,
            content_type="application/json",
            headers={"X-CSRFToken": token},
        )
        self.assertEqual(response.status_code, 413)

    @override_settings(
        DEBUG=False,
        ALLOW_NON_DELIVERING_BACKEND=False,
        EMAIL_BACKEND="django.core.mail.backends.console.EmailBackend",
    )
    def test_production_does_not_report_success_with_a_non_delivering_backend(self):
        """A non-delivering backend in production returns 503, not a false 201."""
        response = self.post_lead(VALID)
        self.assertEqual(response.status_code, 503)

    @override_settings(RATE_LIMIT_LEADS="5/h")
    def test_rate_limit_429_with_retry_after(self):
        """Past the limit the answer is 429 with Retry-After."""
        for _ in range(5):
            self.assertEqual(self.post_lead(VALID).status_code, 201)
        response = self.post_lead(VALID)
        self.assertEqual(response.status_code, 429)
        self.assertIn("Retry-After", response.headers)
