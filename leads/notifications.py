"""Team e-mail for a lead (RF-10, RF-11): the e-mail is the only record.

The site has no database, so the e-mail carries every field of the form plus
the consent stamp (policy version and time, RF-13). The view sends it
synchronously and tells the visitor when the provider fails, so nothing is
lost silently.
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
from leads.catalog import service_names
from leads.choices import DemandType, DesiredDeadline, ReferralSource, Segment

logger = logging.getLogger("leads.notifications")


def lead_context(data: Mapping[str, Any]) -> dict[str, Any]:
    """Turn the cleaned form data into the values shown in the e-mail.

    Args:
        data: ``LeadForm.cleaned_data``.

    Returns:
        The fields with their public labels (segment, deadline, services...).
    """
    referral = data.get("referral_source") or ""
    return {
        "cnpj": data["cnpj"],
        "legal_name": data["legal_name"],
        "trade_name": data.get("trade_name", ""),
        "contact_name": data["contact_name"],
        "job_title": data.get("job_title", ""),
        "email": data["email"],
        "phone": data["phone"],
        "city": data["city"],
        "state": data["state"],
        "segment": Segment(data["segment"]).label,
        "segment_other": data.get("segment_other", ""),
        "services": service_names(list(data.get("services", []))),
        "demand_type": DemandType(data["demand_type"]).label,
        "desired_deadline": DesiredDeadline(data["desired_deadline"]).label,
        "referral_source": ReferralSource(referral).label if referral else "",
        "description": data["description"],
    }


def build_lead_email(data: Mapping[str, Any], *, received_at: datetime) -> EmailMultiAlternatives:
    """Build the text+HTML lead e-mail (RF-11).

    Args:
        data: ``LeadForm.cleaned_data``.
        received_at: When the form was received; shown with the consent stamp.

    Returns:
        The e-mail, addressed to the team, with ``Reply-To`` set to the client.
    """
    lead = lead_context(data)
    cnpj = lead["cnpj"]
    context = {
        "lead": lead,
        "sent_at": sent_at_display(received_at),
        "policy_version": settings.PRIVACY_POLICY_VERSION,
        "phone_display": format_phone_for_display(lead["phone"]),
        "cnpj_display": f"{cnpj[:2]}.{cnpj[2:5]}.{cnpj[5:8]}/{cnpj[8:12]}-{cnpj[12:]}",
    }
    email = EmailMultiAlternatives(
        subject=sanitize_subject(f"Novo lead — {lead['legal_name']}"),
        body=render_to_string("leads/emails/lead_message.txt", context),
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=notification_recipients(),
        reply_to=[lead["email"]],
    )
    email.attach_alternative(
        render_to_string("leads/emails/lead_message.html", context), "text/html"
    )
    return email


def send_lead_email(data: Mapping[str, Any], *, received_at: datetime) -> bool:
    """Send the lead e-mail to the team (RF-11).

    Args:
        data: ``LeadForm.cleaned_data``.
        received_at: When the form was received.

    Returns:
        True only when the e-mail had recipients and the backend accepted it.
        False when no recipient is configured, when sending fails, or when the
        configured backend does not deliver (with a warning in the log).
    """
    return send_notification(lambda: build_lead_email(data, received_at=received_at), logger)
