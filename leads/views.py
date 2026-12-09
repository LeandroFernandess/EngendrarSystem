"""Leads app views.

Services API (RF-02), lead creation (RF-10) and the
privacy policy content (RF-13).
"""

from pathlib import Path

import markdown as md_lib
from django.conf import settings
from django.db import transaction
from django.http import HttpRequest, HttpResponse, JsonResponse
from django.utils import timezone
from django.views.decorators.cache import cache_page
from django.views.decorators.http import require_GET, require_http_methods

from base.client_ip import get_client_ip, hash_ip
from base.http import json_created, json_error, parse_json_body
from base.ratelimit import check_rate_limit

from . import localities, notifications
from .forms import LeadForm
from .models import Lead, Service, Status

SUCCESS_MESSAGE = "Recebemos sua solicitação. Entraremos em contato em até 1 dia útil."

POLICY_SOURCE = Path(settings.BASE_DIR) / "docs" / "politica-de-privacidade.md"


@require_GET
def services_list(request: HttpRequest) -> JsonResponse:
    """Handle GET /api/services/: the active services, ordered by display_order."""
    services = Service.objects.filter(is_active=True).order_by("display_order", "name")
    data = [
        {"code": service.code, "name": service.name, "description": service.description}
        for service in services
    ]
    return JsonResponse(data, safe=False)


@require_GET
def states_list(request: HttpRequest) -> JsonResponse:
    """Handle GET /api/localidades/ufs/: the 27 states (IBGE, static fallback)."""
    return JsonResponse(localities.list_states(), safe=False)


@require_GET
def municipalities_list(request: HttpRequest, state: str) -> JsonResponse:
    """Handle GET /api/localidades/ufs/<UF>/municipios/: the cities of a state.

    Args:
        request: The incoming request.
        state: UF code from the URL, in any case.

    Returns:
        The city names; 404 for an unknown UF and 503 when IBGE is
        unavailable (the form then keeps the city as free text).
    """
    try:
        names = localities.list_municipalities(state)
    except ValueError:
        return JsonResponse({"error": "UF inválida."}, status=404)
    except localities.LocalitiesUnavailableError:
        return JsonResponse({"error": "Lista de cidades indisponível no momento."}, status=503)
    return JsonResponse(names, safe=False)


@require_http_methods(["POST"])
def lead_create(request: HttpRequest) -> HttpResponse:
    """Handle POST /api/leads/: validate, persist, then notify (RF-10, RF-11)."""
    data, error_response = parse_json_body(request)
    if error_response is not None:
        return error_response
    assert data is not None

    # Honeypot: identical success, nothing recorded, nothing sent (RF-10).
    if data.get("website"):
        return json_created(SUCCESS_MESSAGE)

    allowed, retry_after = check_rate_limit(request, "leads", settings.RATE_LIMIT_LEADS)
    if not allowed:
        return JsonResponse(
            {"error": "Muitas tentativas. Tente novamente mais tarde."},
            status=429,
            headers={"Retry-After": str(retry_after)},
        )

    form = LeadForm(data)
    if not form.is_valid():
        return json_error(
            400,
            "Verifique os campos do formulário.",
            fields={
                field: [str(error) for error in errors] for field, errors in form.errors.items()
            },
        )

    cleaned = form.cleaned_data
    lead = Lead.objects.create(
        cnpj=cleaned["cnpj"],
        legal_name=cleaned["legal_name"],
        trade_name=cleaned.get("trade_name", ""),
        contact_name=cleaned["contact_name"],
        job_title=cleaned.get("job_title", ""),
        email=cleaned["email"],
        phone=cleaned["phone"],
        city=cleaned["city"],
        state=cleaned["state"],
        segment=cleaned["segment"],
        segment_other=cleaned.get("segment_other", ""),
        demand_type=cleaned["demand_type"],
        desired_deadline=cleaned["desired_deadline"],
        description=cleaned["description"],
        referral_source=cleaned.get("referral_source") or "",
        status=Status.NEW,
        privacy_consent_at=timezone.now(),
        privacy_policy_version=settings.PRIVACY_POLICY_VERSION,
        source_ip_hash=hash_ip(get_client_ip(request)),
    )
    lead.services.set(Service.objects.filter(code__in=cleaned["services"]))
    # Persist first, send after commit (RF-10, RF-11, D-06).
    transaction.on_commit(lambda: notifications.send_notification(lead))
    return json_created(SUCCESS_MESSAGE)


@require_GET
@cache_page(300)
def privacy_policy(request: HttpRequest) -> JsonResponse:
    """Handle GET /api/privacy-policy/: the policy page content (RF-13).

    The Markdown file in ``docs/`` is the single source of the text; the
    response carries the published version stamp and the raw rendered HTML
    for the SPA page.

    Args:
        request: The incoming request.

    Returns:
        The version and HTML, or 500 when the policy file cannot be read.
    """
    try:
        source = POLICY_SOURCE.read_text(encoding="utf-8")
    except OSError:
        return JsonResponse({"error": "Política indisponível."}, status=500)
    # Only the public content (after the first horizontal rule) is served;
    # the draft header is internal (DP-08).
    content = source
    separator = "\n---\n"
    if separator in content:
        content = content.split(separator, 1)[1]
    html = md_lib.markdown(content, extensions=["tables", "fenced_code"], output_format="html")
    response = JsonResponse({"version": settings.PRIVACY_POLICY_VERSION, "html": html})
    response["Cache-Control"] = "public, max-age=300"
    return response
