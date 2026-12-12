"""Client IP identification behind a reverse proxy (RNF-07, RNF-08, D-07).

The client IP is the **last** value of ``X-Forwarded-For``, the one appended
by the reverse proxy in front of the app; without a proxy that appends it,
the header is client-controlled and ``REMOTE_ADDR`` is the real address. The
IP is never stored: its salted SHA-256 hash is only the rate-limit key (RNF-08).
"""

import hashlib

from django.conf import settings
from django.http import HttpRequest

FORWARDED_HEADER = "X-Forwarded-For"


def get_client_ip(request: HttpRequest) -> str:
    """Return the client IP string (last X-Forwarded-For value, else REMOTE_ADDR)."""
    forwarded = request.headers.get(FORWARDED_HEADER)
    if forwarded:
        return forwarded.split(",")[-1].strip()
    return request.META.get("REMOTE_ADDR", "")


def hash_ip(ip: str) -> str:
    """Hash ``ip + IP_HASH_SALT`` with SHA-256 (RNF-08: the IP itself is never kept)."""
    salt = settings.IP_HASH_SALT
    return hashlib.sha256((ip + salt).encode("utf-8")).hexdigest()
