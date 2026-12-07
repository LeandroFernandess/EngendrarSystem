"""Project security middleware (RNF-05)."""

from django.http import HttpRequest, HttpResponse

# Restrictive Permissions-Policy (RNF-05): the site uses no browser
# capabilities beyond the default; deny everything with a top-level fallback.
PERMISSIONS_POLICY = (
    "accelerometer=(), camera=(), gyroscope=(), magnetometer=(), "
    "microphone=(), payment=(), usb=(), xr-spatial-tracking=()"
)


class PermissionsPolicyMiddleware:
    """Adds ``Permissions-Policy`` to every response (RNF-05)."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request: HttpRequest) -> HttpResponse:
        response = self.get_response(request)
        response.headers.setdefault("Permissions-Policy", PERMISSIONS_POLICY)
        return response
