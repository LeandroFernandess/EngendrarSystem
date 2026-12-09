"""Client IP identification behind Traefik (RNF-07, RNF-08, D-07).

The client IP is the **last** value of ``X-Forwarded-For`` appended by
Traefik (only the trusted proxy may set this header; the Traefik config
restricts ``forwardedHeaders.trustedIPs``). It is never stored in plain
text: forms persist only a salted SHA-256 hash (RNF-08).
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
    """Hash ``ip + IP_HASH_SALT`` with SHA-256 (RNF-08: IPs are stored only hashed)."""
    salt = settings.IP_HASH_SALT
    return hashlib.sha256((ip + salt).encode("utf-8")).hexdigest()
