"""Send a test notification e-mail through the configured backend (RF-11).

Used for the DoD delivery check of Sprint 5::

    python manage.py send_test_email

Uses the same subject/body builders as the real notifications, so a
successful delivery validates SMTP, sender and templates. Never sends from
automated tests (they use ``locmem``).
"""

from typing import Any

from django.conf import settings
from django.core.mail import get_connection
from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone

from contacts import notifications
from contacts.models import ContactMessage


class Command(BaseCommand):
    """Sends one notification through the real backend and templates."""

    help = (
        "Envia um e-mail de teste para NOTIFICATION_RECIPIENTS usando o backend "
        "e os templates reais de notificação (RF-11)."
    )

    def handle(self, *args: Any, **options: Any) -> None:
        """Build a probe contact e-mail and send it to the team recipients.

        Raises:
            CommandError: The backend refused or could not deliver the e-mail.
        """
        probe = ContactMessage(
            pk=0,
            company="Teste de entrega — EngendrarSystem",
            phone="11999990000",
            email=settings.DEFAULT_FROM_EMAIL,
            message=(
                "Mensagem de teste da integração SMTP (Sprint 5). Se você "
                "recebeu este e-mail, a entrega real está funcionando."
            ),
        )
        probe.created_at = timezone.now()
        email = notifications.build_contact_email(probe)
        connection = get_connection()
        try:
            connection.open()
            email.connection = connection
            email.send(fail_silently=False)
            connection.close()
        except Exception as error:
            raise CommandError(f"Falha ao enviar: {error}") from error
        self.stdout.write(
            self.style.SUCCESS(
                f"E-mail de teste enviado para {', '.join(settings.NOTIFICATION_RECIPIENTS)}."
            )
        )
