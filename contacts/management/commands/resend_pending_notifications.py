"""Re-send failed notifications (RF-11, section 12.6).

Cron entry (host, every 15 min)::

    python manage.py resend_pending_notifications

Retries every ``ContactMessage`` (and, from Sprint 6, every ``Lead``) whose
``notified_at`` is null. Exits non-zero when at least one send still fails,
so the cron log records it.
"""

from typing import Any

from django.core.management.base import BaseCommand, CommandParser

from contacts import notifications as contact_notifications
from contacts.models import ContactMessage
from leads import notifications as lead_notifications
from leads.models import Lead


class Command(BaseCommand):
    """Retries every notification that has not been delivered yet."""

    help = "Re-envia notificações pendentes (RF-11) para a caixa da equipe."

    def add_arguments(self, parser: CommandParser) -> None:
        """Declare the command options.

        Args:
            parser: Argument parser of the command.
        """
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Mostra quantos registros pendentes existem sem enviar.",
        )

    def handle(self, *args: Any, **options: Any) -> None:
        """Send the pending contact and lead notifications.

        Raises:
            SystemExit: At least one notification still failed (exit code 1).
        """
        pending_contacts = ContactMessage.objects.filter(notified_at__isnull=True)
        pending_leads = Lead.objects.filter(notified_at__isnull=True)
        if options["dry_run"]:
            self.stdout.write(
                f"Pendentes: {pending_leads.count()} lead(s), {pending_contacts.count()} contato(s)"
            )
            return
        sent = failed = 0
        for message in pending_contacts:
            if contact_notifications.send_notification(message):
                sent += 1
            else:
                failed += 1
        for lead in pending_leads:
            if lead_notifications.send_notification(lead):
                sent += 1
            else:
                failed += 1
        self.stdout.write(f"Enviados: {sent} · Falhas: {failed}")
        if failed:
            self.stderr.write(f"{failed} notificação(ões) continuam pendentes.")
            raise SystemExit(1)
