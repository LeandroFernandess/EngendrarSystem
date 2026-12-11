"""The send_test_email command: delivery check of the configured backend (RF-11, RNF-13)."""

import io
import logging
import socketserver
import threading
from collections.abc import Generator
from contextlib import contextmanager
from typing import Any
from unittest.mock import patch

from django.core import mail
from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import SimpleTestCase, override_settings

SMTP_BACKEND = "django.core.mail.backends.smtp.EmailBackend"
API_KEY = "re_chave_secreta_123"
SMTP_PASSWORD = "senha-smtp-secreta"


class RefusingHandler(socketserver.StreamRequestHandler):
    """A minimal SMTP server that accepts the login and refuses every recipient (550)."""

    def reply(self, line: str) -> None:
        """Write one reply line to the client."""
        self.wfile.write(f"{line}\r\n".encode())

    def handle(self) -> None:
        """Answer the SMTP dialogue until the client quits."""
        self.reply("220 localhost test server")
        for raw in self.rfile:
            command = raw.decode().strip().upper()
            if command.startswith("EHLO"):
                self.wfile.write(b"250-localhost\r\n250 AUTH PLAIN\r\n")
            elif command.startswith("AUTH"):
                self.reply("235 2.7.0 Authentication successful")
            elif command.startswith("MAIL FROM"):
                self.reply("250 OK")
            elif command.startswith("RCPT TO"):
                self.reply("550 5.7.1 The domain is not verified")
            elif command.startswith("QUIT"):
                self.reply("221 Bye")
                return
            else:
                self.reply("250 OK")


class ListHandler(logging.Handler):
    """Keeps the formatted text of every record it receives."""

    def __init__(self) -> None:
        """Start with no records."""
        super().__init__(logging.DEBUG)
        self.lines: list[str] = []

    def emit(self, record: logging.LogRecord) -> None:
        """Store the record message with its traceback text, if any."""
        self.lines.append(self.format(record))


@contextmanager
def captured_logs() -> Generator[ListHandler]:
    """Capture everything logged anywhere while the block runs."""
    handler = ListHandler()
    root = logging.getLogger()
    previous = root.level
    root.addHandler(handler)
    root.setLevel(logging.DEBUG)
    try:
        yield handler
    finally:
        root.removeHandler(handler)
        root.setLevel(previous)


@contextmanager
def refusing_smtp_server() -> Generator[int]:
    """Run the refusing server on a free local port and yield the port."""
    server = socketserver.ThreadingTCPServer(("127.0.0.1", 0), RefusingHandler)
    server.daemon_threads = True
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        yield server.server_address[1]
    finally:
        server.shutdown()
        server.server_close()
        thread.join()


def run_command(*args: str, **kwargs: Any) -> tuple[str, str]:
    """Run send_test_email and return what it wrote to stdout and stderr."""
    out, err = io.StringIO(), io.StringIO()
    call_command("send_test_email", *args, stdout=out, stderr=err, **kwargs)
    return out.getvalue(), err.getvalue()


class SendTestEmailTests(SimpleTestCase):
    """Success, provider refusal and secrecy of the key and the password."""

    @override_settings(
        RESEND_API_KEY=API_KEY,
        EMAIL_HOST="smtp.resend.com",
        EMAIL_HOST_PASSWORD=API_KEY,
        DEFAULT_FROM_EMAIL="Engendrar <nao-responda@engendrar.ind.br>",
    )
    def test_sends_one_email_to_the_given_recipient(self):
        """The recipient is the argument, and the output names backend and host, not secrets."""
        out, _ = run_command("contato.engendrar@gmail.com")
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["contato.engendrar@gmail.com"])
        self.assertEqual(mail.outbox[0].from_email, "Engendrar <nao-responda@engendrar.ind.br>")
        self.assertIn("contato.engendrar@gmail.com", out)
        self.assertIn("locmem", out)
        self.assertIn("smtp.resend.com", out)
        self.assertNotIn(API_KEY, out)

    def test_requires_a_recipient(self):
        """Without the recipient the command stops before sending."""
        with self.assertRaises(CommandError):
            run_command()
        self.assertEqual(mail.outbox, [])

    def test_rejects_an_invalid_recipient(self):
        """A value without a valid address is refused before any send."""
        with self.assertRaises(CommandError):
            run_command("sem-arroba")
        self.assertEqual(mail.outbox, [])

    def test_provider_refusal_fails_and_leaks_no_secret(self):
        """A 550 from the provider ends in CommandError with the provider text, no secrets."""
        with refusing_smtp_server() as port:
            with override_settings(
                EMAIL_BACKEND=SMTP_BACKEND,
                EMAIL_HOST="127.0.0.1",
                EMAIL_PORT=port,
                EMAIL_USE_TLS=False,
                EMAIL_HOST_USER="usuario",
                EMAIL_HOST_PASSWORD=SMTP_PASSWORD,
                RESEND_API_KEY=API_KEY,
                EMAIL_TIMEOUT=5,
            ):
                with captured_logs() as logs, self.assertRaises(CommandError) as raised:
                    run_command("contato.engendrar@gmail.com")
        message = str(raised.exception)
        self.assertIn("550", message)
        self.assertIn("not verified", message)
        everything = message + "\n".join(logs.lines)
        self.assertNotIn(API_KEY, everything)
        self.assertNotIn(SMTP_PASSWORD, everything)

    def test_unreachable_server_fails_and_leaks_no_secret(self):
        """A connection error also ends in CommandError without the secrets."""
        with override_settings(
            EMAIL_BACKEND=SMTP_BACKEND,
            EMAIL_HOST="127.0.0.1",
            EMAIL_PORT=1,
            EMAIL_USE_TLS=False,
            EMAIL_HOST_USER="usuario",
            EMAIL_HOST_PASSWORD=SMTP_PASSWORD,
            RESEND_API_KEY=API_KEY,
            EMAIL_TIMEOUT=2,
        ):
            with self.assertRaises(CommandError) as raised:
                run_command("contato.engendrar@gmail.com")
        self.assertNotIn(API_KEY, str(raised.exception))
        self.assertNotIn(SMTP_PASSWORD, str(raised.exception))

    def test_error_text_is_scrubbed_even_when_the_provider_echoes_a_secret(self):
        """If an error carried the key or the password, the command masks them."""
        leak = OSError(f"login failed for {API_KEY} with {SMTP_PASSWORD}")
        with (
            override_settings(RESEND_API_KEY=API_KEY, EMAIL_HOST_PASSWORD=SMTP_PASSWORD),
            patch(
                "contacts.management.commands.send_test_email.EmailMultiAlternatives.send"
            ) as send,
            self.assertRaises(CommandError) as raised,
        ):
            send.side_effect = leak
            run_command("contato.engendrar@gmail.com")
        self.assertIn("login failed", str(raised.exception))
        self.assertNotIn(API_KEY, str(raised.exception))
        self.assertNotIn(SMTP_PASSWORD, str(raised.exception))
