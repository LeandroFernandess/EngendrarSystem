"""POST /api/leads/ — every RF-10 acceptance criterion (RNF-05, RNF-07)."""

import json
from collections.abc import Mapping

from django.conf import settings
from django.core import mail
from django.core.cache import cache
from django.test import Client, TestCase

from leads.models import Lead, Status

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


class LeadApiBase(TestCase):
    """Client with CSRF checks and helpers to post leads."""

    def setUp(self):
        """Create a CSRF-enforcing client and services; clear the rate-limit cache."""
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
    """POST /api/leads/: every RF-10 acceptance criterion."""

    def test_valid_lead_with_numeric_cnpj_is_created(self):
        """Valid lead with numeric CNPJ is created."""
        response = self.post_lead(VALID)
        self.assertEqual(response.status_code, 201)
        self.assertEqual(
            response.json()["message"],
            "Recebemos sua solicitação. Entraremos em contato em até 1 dia útil.",
        )
        lead = Lead.objects.get()
        self.assertEqual(lead.cnpj, "11222333000181")
        self.assertEqual(lead.status, Status.NEW)
        self.assertEqual(lead.privacy_policy_version, settings.PRIVACY_POLICY_VERSION)
        self.assertIsNotNone(lead.privacy_consent_at)
        self.assertEqual(len(lead.source_ip_hash), 64)
        self.assertEqual(
            list(lead.services.values_list("code", flat=True).order_by("code")),
            ["mechanical_design", "modeling_detailing"],
        )

    def test_valid_alphanumeric_cnpj_is_stored_normalized(self):
        """Valid alphanumeric CNPJ is stored normalized."""
        response = self.post_lead({**VALID, "cnpj": "12.ABC.345/01DE-35"})
        self.assertEqual(response.status_code, 201)
        self.assertEqual(Lead.objects.get().cnpj, "12ABC34501DE35")

    def test_wrong_check_digit_is_rejected(self):
        """Wrong check digit is rejected."""
        response = self.post_lead({**VALID, "cnpj": "11.222.333/0001-82"})
        self.assertEqual(response.status_code, 400)
        self.assertIn("cnpj", response.json()["fields"])
        self.assertEqual(Lead.objects.count(), 0)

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
        self.assertEqual(Lead.objects.count(), 0)

    def test_free_email_provider_is_accepted(self):
        """Free email provider is accepted."""
        response = self.post_lead({**VALID, "email": "responsavel@gmail.com"})
        self.assertEqual(response.status_code, 201)

    def test_cell_phone_rules(self):
        # 11 digits with a landline-shaped third digit is rejected (RF-10).
        """Area code and mobile rules of the phone field."""
        response = self.post_lead({**VALID, "phone": "(31) 1234-12345"})
        self.assertEqual(response.status_code, 400)
        self.assertIn("phone", response.json()["fields"])
        # DDD starting with 0 is rejected.
        response = self.post_lead({**VALID, "phone": "(01) 9 1234-1234"})
        self.assertEqual(response.status_code, 400)

    def test_description_bounds(self):
        """The description must have between 20 and 2000 characters."""
        response = self.post_lead({**VALID, "description": "curta"})
        self.assertEqual(response.status_code, 400)
        self.assertIn("description", response.json()["fields"])

    def test_honeypot_returns_success_without_recording(self):
        """Honeypot returns success without recording."""
        response = self.post_lead({**VALID, "website": "http://spam.example"})
        self.assertEqual(response.status_code, 201)
        self.assertEqual(Lead.objects.count(), 0)
        self.assertEqual(len(mail.outbox), 0)

    def test_missing_csrf_returns_403(self):
        """Missing CSRF returns 403."""
        response = self.post_lead(VALID, token=False)
        self.assertEqual(response.status_code, 403)
        self.assertEqual(Lead.objects.count(), 0)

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

    def test_rate_limit_429_with_retry_after(self):
        """Past the limit the answer is 429 with Retry-After."""
        for _ in range(5):
            self.assertEqual(self.post_lead(VALID).status_code, 201)
        response = self.post_lead(VALID)
        self.assertEqual(response.status_code, 429)
        self.assertIn("Retry-After", response.headers)
