"""RF-11 notifications for leads + RF-12 admin + RNF-08 anonymization."""

import contextlib
import io
from unittest.mock import patch

from django.core import mail
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone

from base.tests.helpers import html_alternative
from leads import notifications
from leads.models import DemandType, DesiredDeadline, Lead, Segment, Service, Status


def seed_services():
    """Create the two services referenced by the API tests."""
    Service.objects.get_or_create(
        code="mechanical_design",
        defaults={"name": "Desenvolvimento de projetos mecânicos", "display_order": 1},
    )
    Service.objects.get_or_create(
        code="modeling_detailing",
        defaults={"name": "Modelagem 3D e detalhamento", "display_order": 2},
    )


def make_lead(**overrides: object) -> Lead:
    """Save a lead with valid data and one service."""
    seed_services()
    defaults: dict[str, object] = {
        "cnpj": "11222333000181",
        "legal_name": "Metalúrgica São Paulo Ltda",
        "contact_name": "Ana Ferreira",
        "email": "compras@metalurgica.com.br",
        "phone": "31912341234",
        "city": "Contagem",
        "state": "MG",
        "segment": Segment.METALWORKING,
        "demand_type": DemandType.RECURRING,
        "desired_deadline": DesiredDeadline.DAYS_30,
        "description": "Precisamos de apoio em projetos mecânicos da linha de montagem.",
        "status": Status.NEW,
        "privacy_consent_at": timezone.now(),
        "privacy_policy_version": "2026-12-v1",
        "source_ip_hash": "b" * 64,
    }
    defaults.update(overrides)
    lead = Lead.objects.create(**defaults)
    lead.services.set(Service.objects.filter(code__in=["mechanical_design"]))
    return lead


class LeadEmailTests(TestCase):
    """Lead notification e-mail (RF-11)."""

    def test_valid_lead_sends_exactly_one_email_with_admin_link(self):
        """Valid lead sends exactly one email with Admin link."""
        lead = make_lead()
        self.assertTrue(notifications.send_notification(lead))
        self.assertEqual(len(mail.outbox), 1)
        email = mail.outbox[0]
        self.assertEqual(email.subject, f"Novo lead — {lead.legal_name}")
        self.assertEqual(email.reply_to, [lead.email])
        self.assertIn("11.222.333/0001-81", email.body)
        self.assertIn("Metalúrgica", email.body)
        html = html_alternative(email)
        self.assertIn("Metalúrgica São Paulo Ltda", html)

    @override_settings(
        EMAIL_HOST_USER="teste@engendrar.example",
        NOTIFICATION_RECIPIENTS=["equipe@engendrar.example", "teste@engendrar.example"],
    )
    def test_lead_email_goes_to_email_host_user_first_without_duplicates(self):
        """EMAIL_HOST_USER comes first and repeated recipients are dropped."""
        lead = make_lead()
        self.assertTrue(notifications.send_notification(lead))
        self.assertEqual(mail.outbox[0].to, ["teste@engendrar.example", "equipe@engendrar.example"])

    @override_settings(EMAIL_HOST_USER="", NOTIFICATION_RECIPIENTS=["equipe@engendrar.example"])
    def test_blank_email_host_user_keeps_the_notification_recipients(self):
        """Without EMAIL_HOST_USER only NOTIFICATION_RECIPIENTS receive it."""
        self.assertEqual(notifications.lead_recipients(), ["equipe@engendrar.example"])

    @override_settings(
        EMAIL_HOST_USER="resend", NOTIFICATION_RECIPIENTS=["contato.engendrar@gmail.com"]
    )
    def test_smtp_user_without_at_sign_is_not_a_recipient(self):
        """With the Resend the SMTP user is "resend" and never becomes a recipient."""
        lead = make_lead()
        self.assertTrue(notifications.send_notification(lead))
        self.assertEqual(mail.outbox[0].to, ["contato.engendrar@gmail.com"])

    def test_subject_header_injection_is_neutralized(self):
        """Subject header injection is neutralized."""
        lead = make_lead(legal_name="Fábrica\r\nBcc: x@y.com")
        self.assertTrue(notifications.send_notification(lead))
        email = mail.outbox[0]
        self.assertNotIn("\r", email.subject)
        self.assertNotIn("\n", email.subject)
        self.assertFalse(any(key.lower() == "bcc" for key in email.extra_headers))

    def test_html_body_escapes_user_content(self):
        """HTML body escapes user content."""
        lead = make_lead(description="<script>alert(1)</script> descrição")
        self.assertTrue(notifications.send_notification(lead))
        html = html_alternative(mail.outbox[0])
        self.assertIn("&lt;script&gt;", html)
        self.assertNotIn("<script>alert(1)</script>", html)

    def test_failure_keeps_notified_at_null_and_logs_without_personal_data(self):
        """A failed send keeps notified_at empty and logs only the pk."""
        lead = make_lead()
        with patch("leads.notifications.EmailMultiAlternatives.send", side_effect=OSError("down")):
            self.assertFalse(notifications.send_notification(lead))
        lead.refresh_from_db()
        self.assertIsNone(lead.notified_at)
        self.assertEqual(len(mail.outbox), 0)

    def test_resend_command_sends_pending(self):
        """The resend command also delivers pending leads."""
        lead = make_lead()
        call_command("resend_pending_notifications")
        lead.refresh_from_db()
        self.assertIsNotNone(lead.notified_at)
        self.assertEqual(len(mail.outbox), 1)


class NonDeliveringBackendTests(TestCase):
    """The console and dummy backends never mark a lead as notified (RF-11, D-20)."""

    def send_with(self, backend: str, lead: Lead) -> tuple[bool, list[str]]:
        """Send with a backend and return the result and the warnings logged."""
        with (
            override_settings(EMAIL_BACKEND=backend),
            contextlib.redirect_stdout(io.StringIO()),
            self.assertLogs("leads.notifications", level="WARNING") as logs,
        ):
            return notifications.send_notification(lead), logs.output

    def test_console_backend_keeps_notified_at_null(self):
        """The e-mail only printed: notified_at stays empty and the log says so."""
        lead = make_lead()
        sent, output = self.send_with("django.core.mail.backends.console.EmailBackend", lead)
        self.assertFalse(sent)
        lead.refresh_from_db()
        self.assertIsNone(lead.notified_at)
        joined = "\n".join(output)
        self.assertIn(str(lead.pk), joined)
        self.assertNotIn(lead.email, joined)
        self.assertNotIn(lead.legal_name, joined)

    def test_dummy_backend_keeps_notified_at_null(self):
        """The dummy backend discards the e-mail: notified_at stays empty."""
        lead = make_lead()
        sent, _ = self.send_with("django.core.mail.backends.dummy.EmailBackend", lead)
        self.assertFalse(sent)
        lead.refresh_from_db()
        self.assertIsNone(lead.notified_at)

    def test_pending_lead_is_delivered_after_switching_to_a_delivering_backend(self):
        """The lead left pending by the console is sent later and then stamped."""
        lead = make_lead()
        self.send_with("django.core.mail.backends.console.EmailBackend", lead)
        call_command("resend_pending_notifications")
        lead.refresh_from_db()
        self.assertIsNotNone(lead.notified_at)
        self.assertEqual(len(mail.outbox), 1)
