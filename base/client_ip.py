"""Client IP identification behind Traefik (RNF-07, RNF-08, D-07).

The client IP is the **last** value of ``X-Forwarded-For`` appended by
Traefik (only the trusted proxy may set this header; the Traefik config
restricts ``forwardedHeaders.trustedIPs``). It is never stored in plain
text: forms persist only a salted SHA-256 hash (RNF-08).
"""

import hashlib

from django.conf import settings

FORWARDED_HEADER = "X-Forwarded-For"


def get_client_ip(request) -> str:
    """Return the client IP string (last X-Forwarded-For value, else REMOTE_ADDR)."""
    forwarded = request.headers.get(FORWARDED_HEADER)
    if forwarded:
        return forwarded.split(",")[-1].strip()
    return request.META.get("REMOTE_ADDR", "")


def hash_ip(ip: str) -> str:
    """SHA-256 of ``ip + IP_HASH_SALT`` (RNF-08: IP stored only as a salted hash)."""
    salt = settings.IP_HASH_SALT
    return hashlib.sha256((ip + salt).encode("utf-8")).hexdigest()
