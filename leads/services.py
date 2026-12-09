"""LGPD data handling for leads and contacts (RF-12, RNF-08)."""

from datetime import datetime, timedelta

from django.utils import timezone

from contacts.models import ContactMessage
from leads.models import Lead

ANONYMIZED_PLACEHOLDER = "(dados anonimizados)"


def anonymize_lead(lead: Lead) -> Lead:
    """Replace personal data of a lead with non-identifying values (RF-12)."""
    lead.contact_name = ANONYMIZED_PLACEHOLDER
    lead.job_title = ""
    lead.email = f"anonimizado-{lead.pk}@exemplo.invalid"
    lead.phone = ""
    lead.description = ANONYMIZED_PLACEHOLDER
    lead.source_ip_hash = "0" * 64
    lead.anonymized_at = timezone.now()
    lead.save(
        update_fields=[
            "contact_name",
            "job_title",
            "email",
            "phone",
            "description",
            "source_ip_hash",
            "anonymized_at",
            "updated_at",
        ]
    )
    return lead


def anonymize_contact(message: ContactMessage) -> ContactMessage:
    """Replace personal data of a contact message (RNF-08)."""
    message.company = ANONYMIZED_PLACEHOLDER
    message.email = f"anonimizado-{message.pk}@exemplo.invalid"
    message.phone = ""
    message.source_ip_hash = "0" * 64
    message.anonymized_at = timezone.now()
    message.save(
        update_fields=[
            "company",
            "email",
            "phone",
            "source_ip_hash",
            "anonymized_at",
            "updated_at",
        ]
    )
    return message


def anonymize_expired_records(
    days: int, contact_days: int, *, now: datetime | None = None
) -> dict[str, int]:
    """Anonymize leads/contacts older than the retention windows (RNF-08).

    Called by the ``anonymize_expired_records`` management command with
    ``LEAD_RETENTION_DAYS`` (default 730) and ``CONTACT_RETENTION_DAYS``
    (default 365).

    Args:
        days: Retention window of leads, in days.
        contact_days: Retention window of contact messages, in days.
        now: Reference time; the current time when omitted.

    Returns:
        How many records were anonymized, as ``{"leads": n, "contacts": n}``.
    """
    now = now or timezone.now()
    lead_cutoff = now - timedelta(days=days)
    contact_cutoff = now - timedelta(days=contact_days)

    count_leads = 0
    for lead in Lead.objects.filter(anonymized_at__isnull=True, created_at__lt=lead_cutoff):
        anonymize_lead(lead)
        count_leads += 1

    count_contacts = 0
    for message in ContactMessage.objects.filter(
        anonymized_at__isnull=True, created_at__lt=contact_cutoff
    ):
        anonymize_contact(message)
        count_contacts += 1

    return {"leads": count_leads, "contacts": count_contacts}
