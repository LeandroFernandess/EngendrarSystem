"""System-check warnings for incoherent e-mail settings (RF-11, RNF-05)."""

from django.core.checks import CheckMessage
from django.test import SimpleTestCase, override_settings

from base.checks import check_email_settings

SMTP = "django.core.mail.backends.smtp.EmailBackend"
CONSOLE = "django.core.mail.backends.console.EmailBackend"
FROM_DOMAIN = "Engendrar Soluções Mecânicas <nao-responda@engendrar.ind.br>"
FROM_GMAIL = "Engendrar Soluções Mecânicas <contato.engendrar@gmail.com>"


def ids(messages: list[CheckMessage]) -> list[str]:
    """List the ids of the check messages."""
    return [str(message.id) for message in messages]


class EmailCheckTests(SimpleTestCase):
    """The checks warn only when the Resend key meets an incoherent setup."""

    @override_settings(
        RESEND_API_KEY="re_chave", EMAIL_BACKEND=CONSOLE, DEFAULT_FROM_EMAIL=FROM_DOMAIN
    )
    def test_key_with_console_backend_warns(self):
        """A key with a backend that does not send is reported."""
        messages = check_email_settings(app_configs=None)
        self.assertEqual(ids(messages), ["engendrar.W001"])
        self.assertNotIn("re_chave", messages[0].msg)

    @override_settings(RESEND_API_KEY="re_chave", EMAIL_BACKEND=SMTP, DEFAULT_FROM_EMAIL=FROM_GMAIL)
    def test_key_with_free_provider_sender_warns(self):
        """The Resend does not accept a gmail.com sender."""
        self.assertEqual(ids(check_email_settings(app_configs=None)), ["engendrar.W002"])

    @override_settings(
        RESEND_API_KEY="re_chave",
        EMAIL_BACKEND=CONSOLE,
        DEFAULT_FROM_EMAIL="contato@Outlook.com",
    )
    def test_both_warnings_can_appear_together(self):
        """Each incoherence has its own warning; a bare address is also parsed."""
        self.assertEqual(
            ids(check_email_settings(app_configs=None)), ["engendrar.W001", "engendrar.W002"]
        )

    @override_settings(
        RESEND_API_KEY="re_chave", EMAIL_BACKEND=SMTP, DEFAULT_FROM_EMAIL=FROM_DOMAIN
    )
    def test_coherent_resend_setup_has_no_warning(self):
        """SMTP plus a verified-domain sender is silent."""
        self.assertEqual(check_email_settings(app_configs=None), [])

    @override_settings(RESEND_API_KEY="", EMAIL_BACKEND=CONSOLE, DEFAULT_FROM_EMAIL=FROM_GMAIL)
    def test_without_key_nothing_is_checked(self):
        """Gmail with the console backend is a valid local setup (D-08)."""
        self.assertEqual(check_email_settings(app_configs=None), [])
