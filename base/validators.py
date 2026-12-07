"""Field validators shared by the contact and lead forms (RF-08, RF-10).

Rules ported 1:1 from the portfolio ``api/lib/contact-validation.js`` and
``assets/js/shared/validation.js``; messages in pt-BR are part of the
public contract (section 7.5).
"""

import re

CONTACT_MESSAGE_MAX = 500
EMAIL_MAX_LENGTH = 254  # RFC 5321; the portfolio cap of 500 is tightened here (RF-08)
PHONE_MIN_DIGITS = 10
PHONE_MAX_DIGITS = 11

CONTROL_CHARS_RE = re.compile(r"[\x00-\x1f\x7f]")
EMAIL_RE = re.compile(
    r"^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$"
)

# Disposable domains rejected by the portfolio (same list, RF-08).
DISPOSABLE_DOMAINS = frozenset(
    {
        "mailinator.com",
        "guerrillamail.com",
        "10minutemail.com",
        "tempon.email",
        "temp-mail.org",
        "throwawaymail.com",
        "yopmail.com",
        "getnada.com",
        "trashmail.com",
        "fakeinbox.com",
        "sharklasers.com",
        "maildrop.cc",
        "dispostable.com",
        "mintemail.com",
        "mailcatch.com",
        "spambog.com",
        "tempinbox.com",
        "example.com",
        "test.com",
        "domain.com",
        "seuemail.com",
    }
)


def has_control_chars(value: str) -> bool:
    """True when the value contains \\x00-\\x1f or \\x7f (RF-08)."""
    return bool(CONTROL_CHARS_RE.search(value))


def only_digits(value: str) -> str:
    return re.sub(r"\D+", "", value or "")


def validate_phone_digits(value: str) -> tuple[bool, str]:
    """10 or 11 digits after normalization (RF-08, RF-10)."""
    digits = only_digits(value)
    if not digits:
        return False, "Telefone é obrigatório."
    if PHONE_MIN_DIGITS <= len(digits) <= PHONE_MAX_DIGITS:
        return True, ""
    return False, "Telefone inválido. Use o formato (31) 9 1234-1234."


def is_disposable_email(email: str) -> bool:
    """Reject disposable domains and ``{local}.com`` (portfolio rule, RF-08)."""
    at = email.rfind("@")
    if at < 0:
        return True
    domain = email[at + 1 :].lower()
    if "." not in domain:
        return True
    if domain in DISPOSABLE_DOMAINS:
        return True
    local = email[:at].lower()
    return domain == f"{local}.com"


def validate_contact_email(value: str) -> tuple[bool, str]:
    """Valid e-mail, <= 254 chars, lowercase-normalized, not disposable (RF-08)."""
    email = (value or "").strip().lower()
    if not email or len(email) > EMAIL_MAX_LENGTH or not EMAIL_RE.fullmatch(email):
        return False, "E-mail inválido."
    if is_disposable_email(email):
        return False, "Por favor, use um provedor de e-mail válido."
    return True, ""
