"""Team e-mail notifications for leads (RF-11) — same contract as contacts."""

import logging

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string
from django.utils import timezone

from base.mail import format_phone_for_display, sanitize_subject, sent_at_display
from leads.models import Lead

logger = logging.getLogger("leads.notifications")


def lead_recipients() -> list[str]:
    """List the recipients of the lead e-mail, without duplicates or blanks.

    ``EMAIL_HOST_USER`` (the mailbox that validates incoming leads, 2026-12-08)
    comes first, followed by ``NOTIFICATION_RECIPIENTS``.

    Returns:
        The e-mail addresses, in that order.
    """
    candidates = [settings.EMAIL_HOST_USER, *settings.NOTIFICATION_RECIPIENTS]
    cleaned = (address.strip() for address in candidates if address and address.strip())
    return list(dict.fromkeys(cleaned))


def build_lead_email(lead: Lead) -> EmailMultiAlternatives:
    """Build the text+HTML lead e-mail with the Admin link (RF-11)."""
    subject = sanitize_subject(f"Novo lead — {lead.legal_name}")
    admin_url = f"{settings.SITE_URL}/{settings.ADMIN_URL}leads/{lead.pk}/change/"
    context = {
        "lead": lead,
        "sent_at": sent_at_display(lead.created_at),
        "admin_url": admin_url,
        "phone_display": format_phone_for_display(lead.phone),
        "cnpj_display": (
            f"{lead.cnpj[:2]}.{lead.cnpj[2:5]}.{lead.cnpj[5:8]}/{lead.cnpj[8:12]}-{lead.cnpj[12:]}"
        ),
    }
    text_body = render_to_string("leads/emails/lead_message.txt", context)
    html_body = render_to_string("leads/emails/lead_message.html", context)
    email = EmailMultiAlternatives(
        subject=subject,
        body=text_body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=lead_recipients(),
        reply_to=[lead.email],
    )
    email.attach_alternative(html_body, "text/html")
    return email


def send_notification(lead: Lead) -> bool:
    """Send one lead notification and stamp ``notified_at`` on success (RF-11).

    Returns:
        True when the lead is (or already was) notified, False on failure.
    """
    if lead.notified_at is not None:
        return True
    try:
        email = build_lead_email(lead)
        email.send(fail_silently=False)
    except Exception:
        # Any provider failure must not lose the lead (it stays pending for
        # the re-send). Log without personal data (RNF-08): only the key.
        logger.exception("Lead notification failed for lead %s", lead.pk)
        return False
    lead.notified_at = timezone.now()
    lead.save(update_fields=["notified_at", "updated_at"])
    return True
