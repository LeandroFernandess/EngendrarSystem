"""RF-12 admin criteria + RNF-08 anonymization (command with fixed dates)."""

from datetime import timedelta

from django.contrib import admin
from django.contrib.auth.models import Group, User
from django.contrib.messages.storage.fallback import FallbackStorage
from django.core import mail
from django.core.management import call_command
from django.test import RequestFactory, TestCase
from django.urls import reverse
from django.utils import timezone

from contacts.models import ContactMessage
from leads.admin import LeadAdmin
from leads.models import Lead, Status
from leads.services import anonymize_expired_records
from leads.tests.test_lead_notifications import make_lead


def make_request(user) -> RequestFactory.request:
    request = RequestFactory().get("/")
    request.user = user
    request.session = {}
    request._messages = FallbackStorage(request)
    return request


class LeadAdminTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.superuser = User.objects.create_superuser("admin", "admin@example.com", "x")
        cls.comercial = User.objects.create_user("comercial", "c@example.com", "x", is_staff=True)
        comercial_group, _ = Group.objects.get_or_create(name="Comercial")
        cls.comercial.groups.add(comercial_group)
        cls.lead_new = make_lead(legal_name="Nova Indústria Ltda")
        cls.lead_contacting = make_lead(legal_name="Ativa Metal Ltda", status=Status.CONTACTING)
        cls.lead_discarded = make_lead(legal_name="Outra Ltda", status=Status.DISCARDED)

    def setUp(self):
        self.admin = LeadAdmin(Lead, admin.site)

    def test_filter_by_new_status(self):

        changelist_url = reverse("admin:leads_lead_changelist")
        self.client.force_login(self.superuser)
        response = self.client.get(changelist_url, {"status__exact": "new"})
        content = response.content.decode("utf-8")
        self.assertIn("Nova Indústria Ltda", content)
        self.assertNotIn("Ativa Metal Ltda", content)

    def test_status_change_updates_status_changed_at(self):
        lead = self.lead_new
        self.assertIsNone(lead.status_changed_at)
        request = make_request(self.superuser)
        lead.status = Status.CONTACTING
        self.admin.save_model(request, lead, None, True)
        lead.refresh_from_db()
        self.assertEqual(lead.status, Status.CONTACTING)
        self.assertIsNotNone(lead.status_changed_at)

    def test_comercial_cannot_delete_a_lead(self):
        self.assertFalse(self.admin.has_delete_permission(make_request(self.comercial)))
        self.assertTrue(self.admin.has_delete_permission(make_request(self.superuser)))
        self.client.force_login(self.comercial)
        delete_url = reverse("admin:leads_lead_delete", args=[self.lead_new.pk])
        # The delete form is never available and a direct POST is 403 (RF-12).
        self.assertEqual(self.client.get(delete_url).status_code, 403)
        self.assertEqual(self.client.post(delete_url).status_code, 403)

    def test_comercial_has_view_and_change_permission(self):
        # Migration 0004 granted view/change of Lead to "Comercial".
        self.assertTrue(self.comercial.has_perm("leads.view_lead"))
        self.assertTrue(self.comercial.has_perm("leads.change_lead"))

    def test_resend_action_sends_notifications(self):
        request = make_request(self.superuser)
        self.admin.resend_notification(request, Lead.objects.all())
        self.assertEqual(len(mail.outbox), 3)

    def test_anonymize_action_replaces_personal_data(self):
        request = make_request(self.superuser)
        self.admin.anonymize_personal_data(request, Lead.objects.filter(pk=self.lead_new.pk))
        self.lead_new.refresh_from_db()
        self.assertIsNotNone(self.lead_new.anonymized_at)
        self.assertEqual(self.lead_new.contact_name, "(dados anonimizados)")
        self.assertEqual(self.lead_new.source_ip_hash, "0" * 64)
        self.assertEqual(self.lead_new.email, f"anonimizado-{self.lead_new.pk}@exemplo.invalid")

    def test_read_only_submitted_fields(self):
        self.client.force_login(self.superuser)
        change_url = reverse("admin:leads_lead_change", args=[self.lead_new.pk])
        response = self.client.get(change_url)
        content = response.content.decode("utf-8")
        # The form only exposes status and internal_notes (RF-12).
        self.assertIn('name="status"', content)
        self.assertIn('name="internal_notes"', content)
        self.assertNotIn('name="email"', content)
        self.assertNotIn('name="contact_name"', content)


class AnonymizeCommandTests(TestCase):
    def _expired_lead(self):
        lead = make_lead()
        Lead.objects.filter(pk=lead.pk).update(created_at=timezone.now() - timedelta(days=731))
        return lead

    def _expired_contact(self):
        message = ContactMessage.objects.create(
            company="Fábrica Antiga Ltda",
            phone="31912341234",
            email="contato@fabrica.com.br",
            message="Mensagem antiga de contato.",
            source_ip_hash="c" * 64,
        )
        ContactMessage.objects.filter(pk=message.pk).update(
            created_at=timezone.now() - timedelta(days=366)
        )
        return message

    def test_anonymize_expired_records(self):
        lead = self._expired_lead()
        contact = self._expired_contact()
        recent_lead = make_lead()
        recent_contact = ContactMessage.objects.create(
            company="Fábrica Nova Ltda",
            phone="31912341234",
            email="contato@nova.com.br",
            message="Mensagem recente.",
            source_ip_hash="d" * 64,
        )

        result = anonymize_expired_records(days=730, contact_days=365)

        self.assertEqual(result, {"leads": 1, "contacts": 1})
        lead.refresh_from_db()
        contact.refresh_from_db()
        recent_lead.refresh_from_db()
        recent_contact.refresh_from_db()
        self.assertEqual(lead.contact_name, "(dados anonimizados)")
        self.assertEqual(contact.company, "(dados anonimizados)")
        self.assertIsNone(recent_lead.anonymized_at)
        self.assertIsNone(recent_contact.anonymized_at)

    def test_command_dry_run_counts_without_anonymizing(self):
        self._expired_lead()
        self._expired_contact()
        call_command("anonymize_expired_records", "--dry-run")
        # Nothing was anonymized by the dry run.
        self.assertEqual(Lead.objects.filter(anonymized_at__isnull=True).count(), 1)
        self.assertEqual(
            ContactMessage.objects.filter(anonymized_at__isnull=True).count(), 1
        )

    def test_command_reports_and_anonymizes(self):
        self._expired_lead()
        self._expired_contact()
        call_command("anonymize_expired_records")
        self.assertEqual(Lead.objects.filter(anonymized_at__isnull=True).count(), 0)
        self.assertEqual(ContactMessage.objects.filter(anonymized_at__isnull=True).count(), 0)
