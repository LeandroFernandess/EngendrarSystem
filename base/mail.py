"""Shared e-mail helpers for the team notifications (RF-11)."""

import re
from typing import Any

from django.utils.timezone import localtime

SUBJECT_MAX_LENGTH = 120
_SUBJECT_STRIP_RE = re.compile(r"[\x00-\x1f\x7f\r\n\t]+")


def sanitize_subject(subject: str) -> str:
    """Strip control characters/line breaks (header injection) and truncate (RF-11)."""
    cleaned = _SUBJECT_STRIP_RE.sub(" ", subject).strip()
    return cleaned[:SUBJECT_MAX_LENGTH]


def _sent_at_display(created_at: Any) -> str:
    """Timestamp in America/Sao_Paulo for the e-mail body (RF-11)."""
    return localtime(created_at).strftime("%d/%m/%Y às %H:%M")


def format_phone_for_display(digits: str) -> str:
    """Display format of a 10/11-digit number, for the e-mail body (RF-08)."""
    d = re.sub(r"\D", "", digits or "")[:11]
    if len(d) == 11:
        return f"({d[0:2]}) {d[2:3]} {d[3:7]}-{d[7:11]}"
    if len(d) == 10:
        return f"({d[0:2]}) {d[2:6]}-{d[6:10]}"
    return d
