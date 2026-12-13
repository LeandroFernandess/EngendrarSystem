"""Shared helpers for the e-mail assertions of the test suite."""

from django.core.mail import EmailMessage, EmailMultiAlternatives


def html_alternative(message: EmailMessage) -> str:
    """Return the HTML body of a notification e-mail (its first text/html part).

    Fails the calling test when the message has no HTML alternative.

    Args:
        message: The sent e-mail, as captured in ``mail.outbox``.

    Returns:
        The HTML content of the first alternative.
    """
    assert isinstance(message, EmailMultiAlternatives), "expected a text+HTML e-mail"
    content, mimetype = message.alternatives[0]
    assert mimetype == "text/html" and isinstance(content, str), "expected an HTML part"
    return content
