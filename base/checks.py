"""System checks for incoherent e-mail settings (RF-11, D-20, RNF-05).

Run by ``python manage.py check`` (and at every start of the server). They
only warn: a local setup with the ``console`` backend is legitimate, but with
``RESEND_API_KEY`` filled it is almost certainly a mistake. Messages never
carry the key.
"""

from collections.abc import Sequence
from email.utils import parseaddr
from typing import Any

from django.apps import AppConfig
from django.conf import settings
from django.core.checks import CheckMessage, Tags, Warning, register

from base.mail import backend_delivers

FREE_PROVIDER_DOMAINS = frozenset({"gmail.com", "outlook.com", "hotmail.com", "yahoo.com"})
SMTP_BACKEND = "django.core.mail.backends.smtp.EmailBackend"


@register(Tags.security, deploy=False)
def check_email_settings(
    app_configs: Sequence[AppConfig] | None, **kwargs: Any
) -> list[CheckMessage]:
    """Warn about a Resend key that meets a backend or sender that cannot use it.

    Args:
        app_configs: Apps being checked; unused (the checks are project-wide).
        **kwargs: Extra arguments Django passes to every check.

    Returns:
        ``engendrar.W001`` when the key is set and the backend is not SMTP, and
        ``engendrar.W002`` when it is set and the sender is a free provider's.
    """
    if not settings.RESEND_API_KEY.strip():
        return []
    messages: list[CheckMessage] = []
    if settings.EMAIL_BACKEND != SMTP_BACKEND:
        shown = "does not deliver" if not backend_delivers() else "is not SMTP"
        messages.append(
            Warning(
                f"RESEND_API_KEY is set but EMAIL_BACKEND {shown}: "
                "no e-mail will go through the Resend.",
                hint=f"Set EMAIL_BACKEND={SMTP_BACKEND} and recreate the container.",
                id="engendrar.W001",
            )
        )
    domain = parseaddr(settings.DEFAULT_FROM_EMAIL)[1].rpartition("@")[2].lower()
    if domain in FREE_PROVIDER_DOMAINS:
        messages.append(
            Warning(
                f"DEFAULT_FROM_EMAIL uses {domain}, which the Resend does not accept as a sender.",
                hint="Use an address of the verified domain (nao-responda@engendrar.ind.br).",
                id="engendrar.W002",
            )
        )
    return messages
