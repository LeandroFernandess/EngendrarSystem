"""Fixed-window rate limiting on the framework cache (RNF-07, D-07).

The counters live in the shared ``DatabaseCache`` so both app replicas see
the same counts without Redis (D-07). Specs use the ``N/h`` and ``N/d``
syntax from settings (``RATE_LIMIT_CONTACT=5/h``, ``RATE_LIMIT_LEADS=5/h,20/d``).
Exceeding the limit returns ``(False, retry_after_seconds)`` so the views
answer ``429`` with ``Retry-After`` (RNF-07). Tests use a LocMem cache.
"""

import re
import time
from typing import Any

from django.core.cache import cache as default_cache
from django.core.exceptions import ImproperlyConfigured

WINDOW_SECONDS = {"h": 3600, "d": 86400}
_SPEC_RE = re.compile(r"(\d+)/(h|d)")
KEY_PREFIX = "rl"


def parse_spec(spec: str) -> list[tuple[int, int]]:
    """Parse ``"5/h,20/d"`` into ``[(5, 3600), (20, 86400)]``."""
    rules: list[tuple[int, int]] = []
    for part in spec.split(","):
        match = _SPEC_RE.fullmatch(part.strip())
        if not match:
            raise ImproperlyConfigured(f"Invalid rate-limit spec: {spec!r}")
        rules.append((int(match.group(1)), WINDOW_SECONDS[match.group(2)]))
    if not rules:
        raise ImproperlyConfigured(f"Empty rate-limit spec: {spec!r}")
    return rules


def _bucket_key(scope: str, identity: str, window: int) -> tuple[str, int]:
    now = int(time.time())
    bucket = now // window
    return f"{KEY_PREFIX}:{scope}:{identity}:{bucket}:{window}", now


def _bump(key: str, timeout: int, value_cache: Any) -> int:
    count = value_cache.get(key)
    if count is None:
        value_cache.add(key, 1, timeout=timeout)
        return 1
    try:
        return value_cache.incr(key)
    except ValueError, KeyError:
        value_cache.add(key, 1, timeout=timeout)
        return 1


def check_rate_limit(
    request, scope: str, spec: str, *, cache: Any | None = None
) -> tuple[bool, int]:
    """Register one hit and decide whether the request passes.

    Returns ``(True, 0)`` when allowed, or ``(False, retry_after_seconds)``
    when any window is exceeded (RNF-07: 429 with ``Retry-After``).
    """
    from base.client_ip import get_client_ip, hash_ip

    value_cache = cache if cache is not None else default_cache
    identity = hash_ip(get_client_ip(request))
    now = int(time.time())
    for limit, window in parse_spec(spec):
        key, _ = _bucket_key(scope, identity, window)
        count = _bump(key, window, value_cache)
        if count > limit:
            reset_at = (now // window + 1) * window
            return False, max(reset_at - now, 1)
    return True, 0
