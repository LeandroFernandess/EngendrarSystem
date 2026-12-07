"""E-mail notifications to the team (RF-11, D-06, D-08).

Sent synchronously through Django's SMTP backend after the transaction
commits (``transaction.on_commit``). ``notified_at`` is written only on a
successful send; failures log **without personal data** and the HTTP
response to the visitor stays 201.
"""

import logging

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string
from django.utils import timezone

from base.mail import (  # noqa: F401 (re-export)
    _sent_at_display,  # noqa: F401 (re-export)
    format_phone_for_display,
    sanitize_subject,
)

logger = logging.getLogger("contacts.notifications")

SUBJECT_MAX_LENGTH = 120


def build_contact_email(msg) -> EmailMultiAlternatives:
    """Build the text+HTML contact e-mail (subject sanitized, body escaped)."""
    subject = sanitize_subject(f"Novo contato — {msg.company}")
    admin_url = f"{settings.SITE_URL}/{settings.ADMIN_URL}"
    context = {
        "message": msg,
        "sent_at": _sent_at_display(msg.created_at),
        "admin_url": admin_url,
        "phone_display": format_phone_for_display(msg.phone),
    }
    text_body = render_to_string("contacts/emails/contact_message.txt", context)
    html_body = render_to_string("contacts/emails/contact_message.html", context)
    email = EmailMultiAlternatives(
        subject=subject,
        body=text_body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=settings.NOTIFICATION_RECIPIENTS,
        reply_to=[msg.email],
    )
    email.attach_alternative(html_body, "text/html")
    return email


def send_notification(msg) -> bool:
    """Send one notification and stamp ``notified_at`` on success (RF-11)."""
    if msg.notified_at is not None:
        return True
    try:
        email = build_contact_email(msg)
        email.send(fail_silently=False)
    except Exception:  # noqa: BLE001 — any provider failure must not lose the message
        # Log without personal data (RNF-08): only the primary key.
        logger.exception("Contact notification failed for message %s", msg.pk)
        return False
    msg.notified_at = timezone.now()
    msg.save(update_fields=["notified_at", "updated_at"])
    return True
