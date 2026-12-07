"""Public shell views: health probe (Sprint 0); SPA shell lands in Sprint 1."""

from django.db import connection
from django.http import JsonResponse
from django.views.decorators.cache import never_cache


@never_cache
def health(request):
    """Health endpoint with a database check (RNF-14).

    Returns 200 ``{"status": "ok"}`` or 503 ``{"status": "unavailable"}``;
    exempt from HTTPS redirect via ``SECURE_REDIRECT_EXEMPT``.
    """
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
    except Exception:
        return JsonResponse({"status": "unavailable"}, status=503)
    return JsonResponse({"status": "ok"})
