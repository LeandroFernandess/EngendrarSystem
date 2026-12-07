"""Leads app views: services API (RF-02); lead creation lands in Sprint 6."""

from django.http import JsonResponse
from django.views.decorators.http import require_GET

from .models import Service


@require_GET
def services_list(request):
    """GET /api/services/ — active services, ordered by display_order."""
    services = Service.objects.filter(is_active=True).order_by("display_order", "name")
    data = [
        {"code": service.code, "name": service.name, "description": service.description}
        for service in services
    ]
    return JsonResponse(data, safe=False)
