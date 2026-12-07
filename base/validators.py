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


# --- CNPJ alfanumérico (IN RFB nº 2.229/2024, vigente desde jul/2026) --------------------

CNPJ_LENGTH = 14
_CNPJ_PATTERNS = re.compile(r"[. /\-]")
_CNPJ_BODY_RE = re.compile(r"[0-9A-Z]{12}")
DV1_WEIGHTS = (5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2)
DV2_WEIGHTS = (6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2)


def normalize_cnpj(value: str) -> str:
    """Uppercase and strip ``.`` ``/`` ``-`` and spaces (RF-10)."""
    return _CNPJ_PATTERNS.sub("", (value or "").upper())


def _cnpj_check_digit(body: str, weights: tuple[int, ...]) -> str:
    value = sum((ord(ch) - 48) * w for ch, w in zip(body, weights, strict=True))
    remainder = value % 11
    return "0" if remainder < 2 else str(11 - remainder)


def validate_cnpj_alphanumeric(value: str) -> tuple[bool, str]:
    """CNPJ alfanumérico: 14 chars, body [0-9A-Z], DVs numeric (RF-10).

    Rejects all-same-character strings. Verification digits use module 11
    with character value = ASCII - 48 and the official weight tables.
    """
    cnpj = normalize_cnpj(value)
    if len(cnpj) != CNPJ_LENGTH:
        return False, "CNPJ inválido."
    if len(set(cnpj)) == 1:
        return False, "CNPJ inválido."
    body, dv = cnpj[:12], cnpj[12:]
    if not _CNPJ_BODY_RE.fullmatch(body):
        return False, "CNPJ inválido."
    if not dv.isdigit():
        return False, "CNPJ inválido."
    d1 = _cnpj_check_digit(body, DV1_WEIGHTS)
    d2 = _cnpj_check_digit(body + d1, DV2_WEIGHTS)
    if dv != d1 + d2:
        return False, "CNPJ inválido."
    return True, ""
