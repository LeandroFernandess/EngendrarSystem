"""Shared e-mail helpers for the team notifications."""

import logging
import re
from collections.abc import Callable
from datetime import datetime

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.utils.timezone import localtime

SUBJECT_MAX_LENGTH = 120
NON_DELIVERING_BACKENDS = frozenset(
    {
        "django.core.mail.backends.console.EmailBackend",
        "django.core.mail.backends.dummy.EmailBackend",
        "django.core.mail.backends.locmem.EmailBackend",
    }
)
_SUBJECT_STRIP_RE = re.compile(r"[\x00-\x1f\x7f\r\n\t]+")


def sanitize_subject(subject: str) -> str:
    """Strip control characters/line breaks (header injection) and truncate."""
    cleaned = _SUBJECT_STRIP_RE.sub(" ", subject).strip()
    return cleaned[:SUBJECT_MAX_LENGTH]


def sent_at_display(created_at: datetime) -> str:
    """Format a timestamp in America/Sao_Paulo for the e-mail body."""
    return localtime(created_at).strftime("%d/%m/%Y às %H:%M")


def format_phone_for_display(digits: str) -> str:
    """Format a 10/11-digit phone number for the e-mail body."""
    d = re.sub(r"\D", "", digits or "")[:11]
    if len(d) == 11:
        return f"({d[0:2]}) {d[2:3]} {d[3:7]}-{d[7:11]}"
    if len(d) == 10:
        return f"({d[0:2]}) {d[2:6]}-{d[6:10]}"
    return d


def notification_recipients() -> list[str]:
    """Return the team recipients of a notification e-mail, without duplicates.

    ``EMAIL_HOST_USER`` comes first, but only when it is an e-mail address:
    with Resend the SMTP user is ``resend``. ``NOTIFICATION_RECIPIENTS``
    follows. An empty list means the message would go nowhere.

    Returns:
        The e-mail addresses, in that order.
    """
    host_user = settings.EMAIL_HOST_USER.strip()
    candidates = [host_user if "@" in host_user else "", *settings.NOTIFICATION_RECIPIENTS]
    cleaned = (address.strip() for address in candidates if address and address.strip())
    return list(dict.fromkeys(cleaned))


def send_notification(build: Callable[[], EmailMultiAlternatives], logger: logging.Logger) -> bool:
    """Build and send a team notification, failing closed in production.

    The console and dummy backends accept a message without delivering it. In
    production, reporting success would make the visitor believe a lead was
    sent when it exists nowhere; the request then has to fail so the visitor
    can retry. In local development the console backend may still be used for
    inspection, but the warning is logged.

    Args:
        build: Callable that returns the message to send.
        logger: Logger of the app that owns the notification.

    Returns:
        True only when the message had recipients and the backend accepted it.
        False when there are no recipients, when sending raises, or when a
        non-delivering backend is configured outside development. The error
        log carries only the exception class, never its message (SMTP errors
        may embed recipient addresses).
    """
    if not backend_delivers():
        if not settings.DEBUG and not settings.ALLOW_NON_DELIVERING_BACKEND:
            logger.error(
                "Notification e-mail not sent: backend %s does not deliver",
                settings.EMAIL_BACKEND,
            )
            return False
        logger.warning(
            "Notification e-mail backend %s does not deliver; using it for development or tests",
            settings.EMAIL_BACKEND,
        )
    email = build()
    if not email.recipients():
        logger.error("Notification e-mail not sent: no recipients configured")
        return False
    try:
        email.send(fail_silently=False)
    except Exception as error:
        logger.error("Notification e-mail failed: %s", type(error).__name__)
        return False
    return True


def backend_delivers() -> bool:
    """Tell whether the configured e-mail backend actually sends messages (D-20).

    The ``console`` and ``dummy`` backends accept a message without error but
    never deliver it, so a notification sent through them must stay pending.

    Returns:
        False for ``console``, ``dummy`` and ``locmem``; True for a backend that
        actually delivers (SMTP, for production).
    """
    return settings.EMAIL_BACKEND not in NON_DELIVERING_BACKENDS
