"""RF-11 notification behaviour: sanitised subject, escaped HTML, failures,
re-send action and the resend command."""

from unittest.mock import patch

from django.core import mail
from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone

from contacts.admin import ContactMessageAdmin
from contacts.models import ContactMessage
from contacts.notifications import sanitize_subject, send_notification


def make_message(**overrides) -> ContactMessage:
    defaults = {
        "company": "Metalúrgica São Paulo Ltda",
        "phone": "31912341234",
        "email": "contato@metalurgica.com.br",
        "message": "Preciso de um projeto mecânico para linha de paletização.",
        "source_ip_hash": "a" * 64,
    }
    defaults.update(overrides)
    return ContactMessage.objects.create(**defaults)


class SubjectSanitizationTests(TestCase):
    def test_removes_line_breaks_and_control_chars(self):
        cleaned = sanitize_subject("Novo lead — Fábrica\r\nBcc: x@y.com\x00")
        self.assertNotIn("\r", cleaned)
        self.assertNotIn("\n", cleaned)
        self.assertNotIn("\x00", cleaned)
        # \r\n became a single space instead of a header injection:
        self.assertIn("Fábrica Bcc: x@y.com", cleaned)

    def test_truncates_to_120(self):
        self.assertEqual(len(sanitize_subject("z" * 500)), 120)


class BuildEmailTests(TestCase):
    def test_subject_header_injection_is_neutralized(self):
        from contacts import notifications as n

        message = make_message(company="Razão\r\nBcc: x@y.com")
        built = n.build_contact_email(message)
        # No line breaks => no header injection possible; the word "Bcc" may
        # remain as plain text in the subject (single line).
        self.assertNotIn("\r", built.subject)
        self.assertNotIn("\n", built.subject)
        # The e-mail is built without a Bcc header (sent via .send()).
        self.assertEqual(built.bcc, [])

    def test_html_body_escapes_user_content(self):
        message = make_message(message="<script>alert(1)</script> Olá")
        from contacts import notifications as n

        built = n.build_contact_email(message)
        html = built.alternatives[0][0]
        self.assertIn("&lt;script&gt;", html)
        self.assertNotIn("<script>alert(1)</script>", html)

    def test_text_and_html_contain_the_fields(self):
        message = make_message()
        from contacts import notifications as n

        built = n.build_contact_email(message)
        self.assertIn("Metalúrgica São Paulo Ltda", built.body)
        self.assertIn("(31) 9 1234-1234", built.body)
        html = built.alternatives[0][0]
        self.assertIn("Metalúrgica São Paulo Ltda", html)


class SendNotificationTests(TestCase):
    def test_success_stamps_notified_at(self):
        message = make_message()
        self.assertTrue(send_notification(message))
        message.refresh_from_db()
        self.assertIsNotNone(message.notified_at)
        self.assertEqual(len(mail.outbox), 1)

    def test_skips_when_already_notified(self):
        message = make_message(notified_at=timezone.now())
        self.assertTrue(send_notification(message))
        self.assertEqual(len(mail.outbox), 0)

    def test_failure_keeps_notified_at_null_and_logs_without_personal_data(self):
        message = make_message()
        with patch(
            "contacts.notifications.EmailMultiAlternatives.send",
            side_effect=OSError("smtp down"),
        ):
            with self.assertLogs("contacts.notifications", level="ERROR") as logs:
                self.assertFalse(send_notification(message))
        message.refresh_from_db()
        self.assertIsNone(message.notified_at)
        self.assertEqual(len(mail.outbox), 0)
        joined = "\n".join(logs.output)
        self.assertNotIn(message.email, joined)
        self.assertNotIn(message.company, joined)
        self.assertIn(str(message.pk), joined)


class ResendCommandTests(TestCase):
    def test_resend_pending_notifications_sends_and_stamps(self):
        message = make_message()
        with patch(
            "contacts.notifications.EmailMultiAlternatives.send",
            side_effect=OSError("down"),
        ):
            send_notification(message)
        self.assertEqual(len(mail.outbox), 0)
        message.refresh_from_db()
        self.assertIsNone(message.notified_at)

        call_command("resend_pending_notifications")
        message.refresh_from_db()
        self.assertIsNotNone(message.notified_at)
        self.assertEqual(len(mail.outbox), 1)

    def test_dry_run_does_not_send(self):
        make_message()
        call_command("resend_pending_notifications", "--dry-run")
        self.assertEqual(len(mail.outbox), 0)

    def test_command_exits_nonzero_when_a_send_still_fails(self):
        make_message()
        with (
            patch("contacts.notifications.send_notification", return_value=False),
            patch(
                "contacts.management.commands.resend_pending_notifications.contact_notifications.send_notification",
                return_value=False,
            ),
        ):
            with self.assertRaises(SystemExit):
                call_command("resend_pending_notifications")


class AdminResendActionTests(TestCase):
    def test_action_renders_and_sends(self):
        message = make_message()
        admin = ContactMessageAdmin(ContactMessage, None)
        from django.contrib.messages.storage.fallback import FallbackStorage
        from django.test import RequestFactory

        request = RequestFactory().get("/")
        request.session = {}
        request._messages = FallbackStorage(request)
        queryset = ContactMessage.objects.all()
        admin.resend_notification(request, queryset)
        message.refresh_from_db()
        self.assertIsNotNone(message.notified_at)
