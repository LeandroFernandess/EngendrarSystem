"""Team e-mail for a contact message (RF-08, RF-11, D-08): the e-mail is the only record.

Sent synchronously through Django's SMTP backend; the site has no database,
so the view tells the visitor when the provider fails. Failures are logged
**without personal data**.
"""

import logging
from collections.abc import Mapping
from datetime import datetime
from typing import Any

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string

from base.mail import (
    format_phone_for_display,
    notification_recipients,
    sanitize_subject,
    send_notification,
    sent_at_display,
)

logger = logging.getLogger("contacts.notifications")


def build_contact_email(
    data: Mapping[str, Any], *, received_at: datetime
) -> EmailMultiAlternatives:
    """Build the text+HTML contact e-mail (subject sanitized, body escaped).

    Args:
        data: ``ContactForm.cleaned_data`` (company, phone, email, message).
        received_at: When the form was received.

    Returns:
        The e-mail, addressed to the team, with ``Reply-To`` set to the sender.
    """
    context = {
        "message": data,
        "sent_at": sent_at_display(received_at),
        "phone_display": format_phone_for_display(data["phone"]),
    }
    email = EmailMultiAlternatives(
        subject=sanitize_subject(f"Novo contato — {data['company']}"),
        body=render_to_string("contacts/emails/contact_message.txt", context),
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=notification_recipients(),
        reply_to=[data["email"]],
    )
    email.attach_alternative(
        render_to_string("contacts/emails/contact_message.html", context), "text/html"
    )
    return email


def send_contact_email(data: Mapping[str, Any], *, received_at: datetime) -> bool:
    """Send the contact e-mail to the team (RF-11).

    Args:
        data: ``ContactForm.cleaned_data``.
        received_at: When the form was received.

    Returns:
        True only when the e-mail had recipients and the backend accepted it.
        False when no recipient is configured, when sending fails, or when the
        configured backend does not deliver (with a warning in the log).
    """
    return send_notification(lambda: build_contact_email(data, received_at=received_at), logger)
