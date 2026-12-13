"""Client IP identification behind a reverse proxy (D-07).

The client IP is the **last** value of ``X-Forwarded-For``, the one appended
by the reverse proxy in front of the app; without a proxy that appends it,
the header is client-controlled and ``REMOTE_ADDR`` is the real address. The
IP is never stored: its salted SHA-256 hash is only the rate-limit key.
"""

import hashlib
import ipaddress

from django.conf import settings
from django.http import HttpRequest

FORWARDED_HEADER = "X-Forwarded-For"


def _normalize_ip(value: str) -> str | None:
    """Return the canonical IP string, or None when ``value`` is not an IP."""
    try:
        return str(ipaddress.ip_address(value.strip()))
    except ValueError:
        return None


def get_client_ip(request: HttpRequest) -> str:
    """Return the client IP string (last valid X-Forwarded-For value, else REMOTE_ADDR).

    The proxy is expected to append the client address as the last
    ``X-Forwarded-For`` value. A malformed value falls back to the
    server-controlled ``REMOTE_ADDR`` instead of becoming a new rate-limit
    bucket for every spoofed string.
    """
    forwarded = request.headers.get(FORWARDED_HEADER)
    if forwarded:
        candidate = _normalize_ip(forwarded.split(",")[-1])
        if candidate is not None:
            return candidate
    remote = request.META.get("REMOTE_ADDR", "")
    return _normalize_ip(remote) or remote


def hash_ip(ip: str) -> str:
    """Hash ``ip + IP_HASH_SALT`` with SHA-256 (the IP itself is never kept)."""
    salt = settings.IP_HASH_SALT
    return hashlib.sha256((ip + salt).encode("utf-8")).hexdigest()
