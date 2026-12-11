"""Contact notifications (RF-11).

Sanitized subject, escaped HTML, failures, the re-send action and the resend
command.
"""

import contextlib
import io
from unittest.mock import patch

from django.contrib.auth.models import User
from django.core import mail
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone

from base.tests.helpers import html_alternative
from contacts.models import ContactMessage
from contacts.notifications import build_contact_email, sanitize_subject, send_notification


def make_message(**overrides: object) -> ContactMessage:
    """Save a contact message with valid data."""
    defaults: dict[str, object] = {
        "company": "Metalúrgica São Paulo Ltda",
        "phone": "31912341234",
        "email": "contato@metalurgica.com.br",
        "message": "Preciso de um projeto mecânico para linha de paletização.",
        "source_ip_hash": "a" * 64,
    }
    defaults.update(overrides)
    return ContactMessage.objects.create(**defaults)


class SubjectSanitizationTests(TestCase):
    """sanitize_subject: no header injection, at most 120 characters."""

    def test_removes_line_breaks_and_control_chars(self):
        """Removes line breaks and control chars."""
        cleaned = sanitize_subject("Novo lead — Fábrica\r\nBcc: x@y.com\x00")
        self.assertNotIn("\r", cleaned)
        self.assertNotIn("\n", cleaned)
        self.assertNotIn("\x00", cleaned)
        self.assertIn("Fábrica Bcc: x@y.com", cleaned)

    def test_truncates_to_120(self):
        """Long subjects are cut at 120 characters."""
        self.assertEqual(len(sanitize_subject("z" * 500)), 120)


class BuildEmailTests(TestCase):
    """Contact e-mail content: escaped HTML, all fields, safe subject."""

    def test_subject_header_injection_is_neutralized(self):
        """Subject header injection is neutralized."""
        message = make_message(company="Razão\r\nBcc: x@y.com")
        built = build_contact_email(message)
        self.assertNotIn("\r", built.subject)
        self.assertNotIn("\n", built.subject)
        self.assertEqual(built.bcc, [])

    def test_html_body_escapes_user_content(self):
        """HTML body escapes user content."""
        message = make_message(message="<script>alert(1)</script> Olá")
        built = build_contact_email(message)
        html = html_alternative(built)
        self.assertIn("&lt;script&gt;", html)
        self.assertNotIn("<script>alert(1)</script>", html)

    def test_text_and_html_contain_the_fields(self):
        """Text and HTML contain the fields."""
        message = make_message()
        built = build_contact_email(message)
        self.assertIn("Metalúrgica São Paulo Ltda", built.body)
        self.assertIn("(31) 9 1234-1234", built.body)
        html = html_alternative(built)
        self.assertIn("Metalúrgica São Paulo Ltda", html)


class SendNotificationTests(TestCase):
    """send_notification: notified_at and failure logging."""

    def test_success_stamps_notified_at(self):
        """A successful send stamps notified_at."""
        message = make_message()
        self.assertTrue(send_notification(message))
        message.refresh_from_db()
        self.assertIsNotNone(message.notified_at)
        self.assertEqual(len(mail.outbox), 1)

    def test_skips_when_already_notified(self):
        """A message already notified is not sent again."""
        message = make_message(notified_at=timezone.now())
        self.assertTrue(send_notification(message))
        self.assertEqual(len(mail.outbox), 0)

    def test_failure_keeps_notified_at_null_and_logs_without_personal_data(self):
        """A failed send keeps notified_at empty and logs only the pk."""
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


class NonDeliveringBackendTests(TestCase):
    """The console and dummy backends never mark a message as notified (RF-11, D-20)."""

    def send_with(self, backend: str, message: ContactMessage) -> tuple[bool, list[str]]:
        """Send with a backend and return the result and the warnings logged."""
        with (
            override_settings(EMAIL_BACKEND=backend),
            contextlib.redirect_stdout(io.StringIO()),
            self.assertLogs("contacts.notifications", level="WARNING") as logs,
        ):
            return send_notification(message), logs.output

    def test_console_backend_keeps_notified_at_null(self):
        """The e-mail only printed: notified_at stays empty and the log has no personal data."""
        message = make_message()
        sent, output = self.send_with("django.core.mail.backends.console.EmailBackend", message)
        self.assertFalse(sent)
        message.refresh_from_db()
        self.assertIsNone(message.notified_at)
        joined = "\n".join(output)
        self.assertIn(str(message.pk), joined)
        self.assertNotIn(message.email, joined)
        self.assertNotIn(message.company, joined)

    def test_dummy_backend_keeps_notified_at_null(self):
        """The dummy backend discards the e-mail: notified_at stays empty."""
        message = make_message()
        sent, _ = self.send_with("django.core.mail.backends.dummy.EmailBackend", message)
        self.assertFalse(sent)
        message.refresh_from_db()
        self.assertIsNone(message.notified_at)

    def test_pending_message_is_delivered_after_switching_to_a_delivering_backend(self):
        """The message left pending by the console is sent later and then stamped."""
        message = make_message()
        self.send_with("django.core.mail.backends.console.EmailBackend", message)
        call_command("resend_pending_notifications")
        message.refresh_from_db()
        self.assertIsNotNone(message.notified_at)
        self.assertEqual(len(mail.outbox), 1)


class ResendCommandTests(TestCase):
    """resend_pending_notifications command."""

    def test_resend_pending_notifications_sends_and_stamps(self):
        """Pending messages are sent and stamped."""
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
        """--dry-run only counts the pending messages."""
        make_message()
        call_command("resend_pending_notifications", "--dry-run")
        self.assertEqual(len(mail.outbox), 0)

    def test_command_exits_nonzero_when_a_send_still_fails(self):
        """The command exits with 1 when a send still fails."""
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
    """The Admin re-send action for contact messages."""

    def test_action_renders_and_sends(self):
        """The Admin action runs and sends the notifications."""
        message = make_message()
        superuser = User.objects.create_superuser("admin", "admin@example.com", "x")
        self.client.force_login(superuser)
        response = self.client.post(
            reverse("admin:contacts_contactmessage_changelist"),
            {"action": "resend_notification", "_selected_action": [message.pk]},
        )
        self.assertEqual(response.status_code, 302)
        message.refresh_from_db()
        self.assertIsNotNone(message.notified_at)
