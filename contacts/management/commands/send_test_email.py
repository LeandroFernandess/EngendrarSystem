"""Send a test e-mail through the configured backend to one recipient (RF-11).

Used to confirm the real delivery (D-20)::

    python manage.py send_test_email contato.engendrar@gmail.com

Uses the same subject/body builders as the real notifications, so a
successful delivery validates SMTP, sender and templates. Prints the backend,
the host and the result; on failure it prints the provider's error and exits
with a non-zero code. The Resend key and the SMTP password never reach the
output (they are masked even if an error repeats them). Never sends from
automated tests (they use ``locmem``).
"""

from typing import Any

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.mail import EmailMultiAlternatives
from django.core.management.base import BaseCommand, CommandError, CommandParser
from django.core.validators import validate_email
from django.utils import timezone

from contacts import notifications
from contacts.models import ContactMessage

MASK = "***"


def scrub(text: str) -> str:
    """Mask the Resend key and the SMTP password in a text.

    Args:
        text: Text that may repeat a secret (an error from the provider).

    Returns:
        The text with every occurrence of the secrets replaced by ``***``.
    """
    for secret in (settings.RESEND_API_KEY, settings.EMAIL_HOST_PASSWORD):
        if secret.strip():
            text = text.replace(secret, MASK)
    return text


class Command(BaseCommand):
    """Sends one notification through the real backend and templates."""

    help = (
        "Envia um e-mail de teste ao destinatário informado usando o backend "
        "e os templates reais de notificação (RF-11)."
    )

    def add_arguments(self, parser: CommandParser) -> None:
        """Declare the recipient argument."""
        parser.add_argument("recipient", help="Endereço que receberá o e-mail de teste.")

    def handle(self, *args: Any, **options: Any) -> None:
        """Build a probe contact e-mail and send it to the recipient.

        Raises:
            CommandError: The recipient is not an address, or the backend
                refused or could not deliver the e-mail.
        """
        recipient: str = options["recipient"].strip()
        try:
            validate_email(recipient)
        except ValidationError as error:
            raise CommandError(f"Destinatário inválido: {recipient!r}.") from error
        probe = ContactMessage(
            pk=0,
            company="Teste de entrega — EngendrarSystem",
            phone="11999990000",
            email=settings.DEFAULT_FROM_EMAIL,
            message=(
                "Mensagem de teste da entrega de e-mail. Se você recebeu este "
                "e-mail, o provedor, o remetente e os modelos estão funcionando."
            ),
        )
        probe.created_at = timezone.now()
        email: EmailMultiAlternatives = notifications.build_contact_email(probe)
        email.to = [recipient]
        backend = settings.EMAIL_BACKEND.rsplit(".", 2)[-2]
        host = settings.EMAIL_HOST or "—"
        self.stdout.write(f"Backend: {backend} · host: {host} · remetente: {email.from_email}")
        try:
            email.send(fail_silently=False)
        except Exception as error:
            raise CommandError(f"Falha ao enviar: {scrub(str(error))}") from error
        self.stdout.write(
            self.style.SUCCESS(f"E-mail de teste entregue ao backend para {recipient}.")
        )
