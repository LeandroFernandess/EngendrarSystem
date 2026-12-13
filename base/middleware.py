"""Project security middleware."""

from collections.abc import Callable

from django.http import HttpRequest, HttpResponse

PERMISSIONS_POLICY = (
    "accelerometer=(), camera=(), gyroscope=(), magnetometer=(), "
    "microphone=(), payment=(), usb=(), xr-spatial-tracking=(), "
    "geolocation=(), fullscreen=(), clipboard-read=(), clipboard-write=()"
)


class PermissionsPolicyMiddleware:
    """Adds ``Permissions-Policy`` to every response."""

    def __init__(self, get_response: Callable[[HttpRequest], HttpResponse]) -> None:
        """Keep the next handler of the middleware chain.

        Args:
            get_response: The next middleware or the view.
        """
        self.get_response = get_response

    def __call__(self, request: HttpRequest) -> HttpResponse:
        """Add the header unless the view already set one."""
        response = self.get_response(request)
        response.headers.setdefault("Permissions-Policy", PERMISSIONS_POLICY)
        return response
