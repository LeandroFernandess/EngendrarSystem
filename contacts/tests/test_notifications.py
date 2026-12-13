"""Contact e-mail: sanitized subject, escaped HTML and failures."""

import contextlib
import io
import smtplib
from datetime import UTC, datetime
from typing import Any
from unittest.mock import patch

from django.core import mail
from django.test import SimpleTestCase, override_settings

from base.mail import sanitize_subject
from base.tests.helpers import html_alternative
from contacts.notifications import build_contact_email, send_contact_email

RECEIVED_AT = datetime(2026, 12, 11, 13, 30, tzinfo=UTC)


def message_data(**overrides: object) -> dict[str, Any]:
    """Return the cleaned data of a valid contact, as ``ContactForm`` produces it."""
    data: dict[str, Any] = {
        "company": "Metalúrgica São Paulo Ltda",
        "phone": "31912341234",
        "email": "contato@metalurgica.com.br",
        "message": "Preciso de um projeto mecânico para linha de paletização.",
    }
    data.update(overrides)
    return data


class SubjectSanitizationTests(SimpleTestCase):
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


class BuildEmailTests(SimpleTestCase):
    """Contact e-mail content: escaped HTML, all fields, safe subject."""

    def test_subject_header_injection_is_neutralized(self):
        """Subject header injection is neutralized."""
        built = build_contact_email(
            message_data(company="Razão\r\nBcc: x@y.com"), received_at=RECEIVED_AT
        )
        self.assertNotIn("\r", built.subject)
        self.assertNotIn("\n", built.subject)
        self.assertEqual(built.bcc, [])

    def test_html_body_escapes_user_content(self):
        """HTML body escapes user content."""
        built = build_contact_email(
            message_data(message="<script>alert(1)</script> Olá"), received_at=RECEIVED_AT
        )
        html = html_alternative(built)
        self.assertIn("&lt;script&gt;", html)
        self.assertNotIn("<script>alert(1)</script>", html)

    def test_text_and_html_contain_the_fields(self):
        """Text and HTML contain the fields; Reply-To is the sender."""
        built = build_contact_email(message_data(), received_at=RECEIVED_AT)
        self.assertIn("Metalúrgica São Paulo Ltda", built.body)
        self.assertIn("(31) 9 1234-1234", built.body)
        self.assertEqual(built.reply_to, ["contato@metalurgica.com.br"])
        html = html_alternative(built)
        self.assertIn("Metalúrgica São Paulo Ltda", html)


class SendContactEmailTests(SimpleTestCase):
    """send_contact_email: delivery and failure logging."""

    def test_success_sends_one_email(self):
        """A successful send puts one e-mail in the outbox."""
        self.assertTrue(send_contact_email(message_data(), received_at=RECEIVED_AT))
        self.assertEqual(len(mail.outbox), 1)

    def test_failure_returns_false_and_logs_without_personal_data(self):
        """A failed send returns False and the log carries no personal data."""
        with (
            patch(
                "contacts.notifications.EmailMultiAlternatives.send",
                side_effect=OSError("smtp down"),
            ),
            self.assertLogs("contacts.notifications", level="ERROR") as logs,
        ):
            self.assertFalse(send_contact_email(message_data(), received_at=RECEIVED_AT))
        self.assertEqual(len(mail.outbox), 0)
        joined = "\n".join(logs.output)
        self.assertNotIn("contato@metalurgica.com.br", joined)
        self.assertNotIn("Metalúrgica São Paulo Ltda", joined)

    def test_smtp_refusal_logs_only_the_exception_class(self):
        """SMTP refusals embed the recipient, which must not reach the log."""
        refusal = smtplib.SMTPRecipientsRefused(
            {"contato@metalurgica.com.br": (550, b"mailbox unavailable")}
        )
        with (
            patch(
                "contacts.notifications.EmailMultiAlternatives.send",
                side_effect=refusal,
            ),
            self.assertLogs("contacts.notifications", level="ERROR") as logs,
        ):
            self.assertFalse(send_contact_email(message_data(), received_at=RECEIVED_AT))
        joined = "\n".join(logs.output)
        self.assertIn("SMTPRecipientsRefused", joined)
        self.assertNotIn("contato@metalurgica.com.br", joined)

    @override_settings(NOTIFICATION_RECIPIENTS=[], EMAIL_HOST_USER="")
    def test_no_recipient_is_a_failure_and_logs_an_error(self):
        """An empty recipient list is a failure, not a silent success."""
        with self.assertLogs("contacts.notifications", level="ERROR") as logs:
            self.assertFalse(send_contact_email(message_data(), received_at=RECEIVED_AT))
        self.assertIn("no recipients configured", "\n".join(logs.output))
        self.assertEqual(len(mail.outbox), 0)


class NonDeliveringBackendTests(SimpleTestCase):
    """The console and dummy backends accept the e-mail and warn (D-20)."""

    def send_with(self, backend: str) -> tuple[bool, list[str]]:
        """Send with a backend and return the result and the warnings logged."""
        with (
            override_settings(EMAIL_BACKEND=backend),
            contextlib.redirect_stdout(io.StringIO()),
            self.assertLogs("contacts.notifications", level="WARNING") as logs,
        ):
            return send_contact_email(message_data(), received_at=RECEIVED_AT), logs.output

    def test_console_backend_warns_without_personal_data(self):
        """The e-mail is only printed: the log says so, without personal data."""
        sent, output = self.send_with("django.core.mail.backends.console.EmailBackend")
        self.assertTrue(sent)
        joined = "\n".join(output)
        self.assertIn("does not deliver", joined)
        self.assertNotIn("contato@metalurgica.com.br", joined)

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
            self.assertLogs("contacts.notifications", level="ERROR") as logs,
        ):
            sent = send_contact_email(message_data(), received_at=RECEIVED_AT)
        self.assertFalse(sent)
        self.assertIn("does not deliver", "\n".join(logs.output))
        self.assertEqual(len(mail.outbox), 0)
