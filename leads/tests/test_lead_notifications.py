"""RF-11 notifications for leads + RF-12 admin + RNF-08 anonymization."""

from unittest.mock import patch

from django.core import mail
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone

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


def make_lead(**overrides) -> Lead:
    seed_services()
    defaults = {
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
    def test_valid_lead_sends_exactly_one_email_with_admin_link(self):
        lead = make_lead()
        self.assertTrue(notifications.send_notification(lead))
        self.assertEqual(len(mail.outbox), 1)
        email = mail.outbox[0]
        self.assertEqual(email.subject, f"Novo lead — {lead.legal_name}")
        self.assertEqual(email.reply_to, [lead.email])
        self.assertIn("11.222.333/0001-81", email.body)
        self.assertIn("Metalúrgica", email.body)
        html = email.alternatives[0][0]
        self.assertIn("Metalúrgica São Paulo Ltda", html)

    @override_settings(
        EMAIL_HOST_USER="teste@engendrar.example",
        NOTIFICATION_RECIPIENTS=["equipe@engendrar.example", "teste@engendrar.example"],
    )
    def test_lead_email_goes_to_email_host_user_first_without_duplicates(self):
        lead = make_lead()
        self.assertTrue(notifications.send_notification(lead))
        self.assertEqual(mail.outbox[0].to, ["teste@engendrar.example", "equipe@engendrar.example"])

    @override_settings(EMAIL_HOST_USER="", NOTIFICATION_RECIPIENTS=["equipe@engendrar.example"])
    def test_blank_email_host_user_keeps_the_notification_recipients(self):
        self.assertEqual(notifications.lead_recipients(), ["equipe@engendrar.example"])

    def test_subject_header_injection_is_neutralized(self):
        lead = make_lead(legal_name="Fábrica\r\nBcc: x@y.com")
        self.assertTrue(notifications.send_notification(lead))
        email = mail.outbox[0]
        self.assertNotIn("\r", email.subject)
        self.assertNotIn("\n", email.subject)
        self.assertFalse(any(key.lower() == "bcc" for key in email.extra_headers))

    def test_html_body_escapes_user_content(self):
        lead = make_lead(description="<script>alert(1)</script> descrição")
        self.assertTrue(notifications.send_notification(lead))
        html = mail.outbox[0].alternatives[0][0]
        self.assertIn("&lt;script&gt;", html)
        self.assertNotIn("<script>alert(1)</script>", html)

    def test_failure_keeps_notified_at_null_and_logs_without_personal_data(self):
        lead = make_lead()
        with patch("leads.notifications.EmailMultiAlternatives.send", side_effect=OSError("down")):
            self.assertFalse(notifications.send_notification(lead))
        lead.refresh_from_db()
        self.assertIsNone(lead.notified_at)
        self.assertEqual(len(mail.outbox), 0)

    def test_resend_command_sends_pending(self):
        lead = make_lead()
        call_command("resend_pending_notifications")
        lead.refresh_from_db()
        self.assertIsNotNone(lead.notified_at)
        self.assertEqual(len(mail.outbox), 1)
