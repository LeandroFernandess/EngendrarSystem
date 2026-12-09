"""Anonymize expired leads and contact messages (RF-12, RNF-08).

Daily cron entry (host)::

    python manage.py anonymize_expired_records

Windows come from ``LEAD_RETENTION_DAYS`` (default 730) and
``CONTACT_RETENTION_DAYS`` (default 365).
"""

from datetime import timedelta
from typing import Any

from django.conf import settings
from django.core.management.base import BaseCommand, CommandParser
from django.utils import timezone

from contacts.models import ContactMessage
from leads.models import Lead
from leads.services import anonymize_expired_records


class Command(BaseCommand):
    """Anonymizes leads and contacts past their retention window."""

    help = (
        "Anonimiza leads e mensagens de contato vencidos (RNF-08), usando "
        "LEAD_RETENTION_DAYS e CONTACT_RETENTION_DAYS."
    )

    def add_arguments(self, parser: CommandParser) -> None:
        """Declare the command options.

        Args:
            parser: Argument parser of the command.
        """
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Mostra quantos registros venceriam, sem anonimizar.",
        )

    def handle(self, *args: Any, **options: Any) -> None:
        """Anonymize the expired records, or only count them with ``--dry-run``."""
        if options["dry_run"]:
            now = timezone.now()
            lead_cutoff = now - timedelta(days=settings.LEAD_RETENTION_DAYS)
            contact_cutoff = now - timedelta(days=settings.CONTACT_RETENTION_DAYS)
            leads = Lead.objects.filter(
                anonymized_at__isnull=True, created_at__lt=lead_cutoff
            ).count()
            contacts = ContactMessage.objects.filter(
                anonymized_at__isnull=True, created_at__lt=contact_cutoff
            ).count()
            self.stdout.write(f"Venceriam: {leads} lead(s), {contacts} contato(s)")
            return
        result = anonymize_expired_records(
            days=settings.LEAD_RETENTION_DAYS,
            contact_days=settings.CONTACT_RETENTION_DAYS,
        )
        self.stdout.write(
            f"Anonimizados: {result['leads']} lead(s), {result['contacts']} contato(s)"
        )
