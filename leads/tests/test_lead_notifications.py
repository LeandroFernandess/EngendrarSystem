"""lead e-mail: content, recipients, escaping and failures."""

import contextlib
import io
from datetime import UTC, datetime
from typing import Any
from unittest.mock import patch

from django.core import mail
from django.test import SimpleTestCase, override_settings

from base.mail import notification_recipients
from base.tests.helpers import html_alternative
from leads import notifications

RECEIVED_AT = datetime(2026, 12, 11, 13, 30, tzinfo=UTC)


def lead_data(**overrides: object) -> dict[str, Any]:
    """Return the cleaned data of a valid lead, as ``LeadForm`` produces it."""
    data: dict[str, Any] = {
        "cnpj": "11222333000181",
        "legal_name": "Metalúrgica São Paulo Ltda",
        "trade_name": "",
        "contact_name": "Ana Ferreira",
        "job_title": "",
        "email": "compras@metalurgica.com.br",
        "phone": "31912341234",
        "city": "Contagem",
        "state": "MG",
        "segment": "metalworking",
        "segment_other": "",
        "services": ["mechanical_design"],
        "demand_type": "recurring",
        "desired_deadline": "days_30",
        "description": "Precisamos de apoio em projetos mecânicos da linha de montagem.",
        "referral_source": "",
    }
    data.update(overrides)
    return data


def send(**overrides: object) -> bool:
    """Send the lead e-mail of ``lead_data(**overrides)``."""
    return notifications.send_lead_email(lead_data(**overrides), received_at=RECEIVED_AT)


class LeadEmailTests(SimpleTestCase):
    """Lead notification e-mail."""

    def test_valid_lead_sends_exactly_one_email_with_every_field(self):
        """A valid lead sends one e-mail with the labels and the consent stamp."""
        self.assertTrue(send())
        self.assertEqual(len(mail.outbox), 1)
        email = mail.outbox[0]
        self.assertEqual(email.subject, "Novo lead — Metalúrgica São Paulo Ltda")
        self.assertEqual(email.reply_to, ["compras@metalurgica.com.br"])
        self.assertIn("11.222.333/0001-81", email.body)
        self.assertIn("Segmento: Metalúrgica", email.body)
        self.assertIn("- Desenvolvimento de projetos mecânicos", email.body)
        self.assertIn("Tipo de demanda: Recorrente", email.body)
        self.assertIn("Prazo desejado: Até 30 dias", email.body)
        self.assertIn("Como conheceu: —", email.body)
        self.assertIn("(31) 9 1234-1234", email.body)
        self.assertIn("Consentimento com a Política de Privacidade", email.body)
        html = html_alternative(email)
        self.assertIn("Metalúrgica São Paulo Ltda", html)
        self.assertIn("Desenvolvimento de projetos mecânicos", html)

    def test_segment_other_and_referral_are_shown(self):
        """The free-text segment and the referral source appear with their labels."""
        self.assertTrue(send(segment="other", segment_other="Mineração", referral_source="google"))
        body = mail.outbox[0].body
        self.assertIn("Segmento: Outro (Mineração)", body)
        self.assertIn("Como conheceu: Google", body)

    @override_settings(
        EMAIL_HOST_USER="teste@engendrar.example",
        NOTIFICATION_RECIPIENTS=["equipe@engendrar.example", "teste@engendrar.example"],
    )
    def test_lead_email_goes_to_email_host_user_first_without_duplicates(self):
        """EMAIL_HOST_USER comes first and repeated recipients are dropped."""
        self.assertTrue(send())
        self.assertEqual(mail.outbox[0].to, ["teste@engendrar.example", "equipe@engendrar.example"])

    @override_settings(EMAIL_HOST_USER="", NOTIFICATION_RECIPIENTS=["equipe@engendrar.example"])
    def test_blank_email_host_user_keeps_the_notification_recipients(self):
        """Without EMAIL_HOST_USER only NOTIFICATION_RECIPIENTS receive it."""
        self.assertEqual(notification_recipients(), ["equipe@engendrar.example"])

    @override_settings(
        EMAIL_HOST_USER="resend", NOTIFICATION_RECIPIENTS=["contato.engendrar@gmail.com"]
    )
    def test_smtp_user_without_at_sign_is_not_a_recipient(self):
        """With the Resend the SMTP user is "resend" and never becomes a recipient."""
        self.assertTrue(send())
        self.assertEqual(mail.outbox[0].to, ["contato.engendrar@gmail.com"])

    def test_subject_header_injection_is_neutralized(self):
        """Subject header injection is neutralized."""
        self.assertTrue(send(legal_name="Fábrica\r\nBcc: x@y.com"))
        email = mail.outbox[0]
        self.assertNotIn("\r", email.subject)
        self.assertNotIn("\n", email.subject)
        self.assertFalse(any(key.lower() == "bcc" for key in email.extra_headers))

    def test_html_body_escapes_user_content(self):
        """HTML body escapes user content."""
        self.assertTrue(send(description="<script>alert(1)</script> descrição"))
        html = html_alternative(mail.outbox[0])
        self.assertIn("&lt;script&gt;", html)
        self.assertNotIn("<script>alert(1)</script>", html)

    def test_failure_returns_false_and_logs_without_personal_data(self):
        """A failed send returns False and the log carries no personal data."""
        with (
            patch("leads.notifications.EmailMultiAlternatives.send", side_effect=OSError("down")),
            self.assertLogs("leads.notifications", level="ERROR") as logs,
        ):
            self.assertFalse(send())
        joined = "\n".join(logs.output)
        self.assertNotIn("compras@metalurgica.com.br", joined)
        self.assertNotIn("Metalúrgica São Paulo Ltda", joined)
        self.assertEqual(len(mail.outbox), 0)

    @override_settings(NOTIFICATION_RECIPIENTS=[], EMAIL_HOST_USER="")
    def test_no_recipient_is_a_failure_and_logs_an_error(self):
        """An empty recipient list is a failure, not a silent success."""
        with self.assertLogs("leads.notifications", level="ERROR") as logs:
            self.assertFalse(send())
        self.assertIn("no recipients configured", "\n".join(logs.output))
        self.assertEqual(len(mail.outbox), 0)


class NonDeliveringBackendTests(SimpleTestCase):
    """The console and dummy backends accept the e-mail and warn (D-20)."""

    def send_with(self, backend: str) -> tuple[bool, list[str]]:
        """Send with a backend and return the result and the warnings logged."""
        with (
            override_settings(EMAIL_BACKEND=backend),
            contextlib.redirect_stdout(io.StringIO()),
            self.assertLogs("leads.notifications", level="WARNING") as logs,
        ):
            return send(), logs.output

    def test_console_backend_warns_without_personal_data(self):
        """The e-mail is only printed: the log says so, without personal data."""
        sent, output = self.send_with("django.core.mail.backends.console.EmailBackend")
        self.assertTrue(sent)
        joined = "\n".join(output)
        self.assertIn("does not deliver", joined)
        self.assertNotIn("compras@metalurgica.com.br", joined)

    def test_dummy_backend_warns(self):
        """The dummy backend discards the e-mail and the log says so."""
        sent, output = self.send_with("django.core.mail.backends.dummy.EmailBackend")
        self.assertTrue(sent)
        self.assertIn("does not deliver", "\n".join(output))

    @override_settings(DEBUG=False, ALLOW_NON_DELIVERING_BACKEND=False)
    def test_production_fails_closed_with_a_non_delivering_backend(self):
        """Production never reports success when the backend cannot deliver."""
        with (
            override_settings(EMAIL_BACKEND="django.core.mail.backends.console.EmailBackend"),
            self.assertLogs("leads.notifications", level="ERROR") as logs,
        ):
            sent = send()
        self.assertFalse(sent)
        self.assertIn("does not deliver", "\n".join(logs.output))
        self.assertEqual(len(mail.outbox), 0)
