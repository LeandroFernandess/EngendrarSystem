"""Leads app views.

Services API , lead creation and the
privacy policy content.
"""

from pathlib import Path

import markdown as md_lib
from django.conf import settings
from django.http import HttpRequest, HttpResponse, JsonResponse
from django.utils import timezone
from django.views.decorators.cache import cache_page
from django.views.decorators.http import require_GET, require_http_methods

from base.http import json_created, json_error, parse_json_body
from base.ratelimit import check_rate_limit

from . import localities, notifications
from .catalog import SERVICES
from .forms import LeadForm

SUCCESS_MESSAGE = (
    "Recebemos sua solicitação e agradecemos o contato. "
    "Retornaremos em breve no seu e-mail ou WhatsApp."
)
SEND_FAILED_MESSAGE = (
    "Não conseguimos enviar sua solicitação agora. Tente de novo em alguns minutos "
    "ou fale com a gente pelo WhatsApp."
)

POLICY_SOURCE = Path(settings.BASE_DIR) / "docs" / "politica-de-privacidade.md"
PUBLIC_CONTENT_END = "<!-- FIM DO CONTEÚDO PÚBLICO"


@require_GET
def services_list(request: HttpRequest) -> JsonResponse:
    """Handle GET /api/services/: the official services, in display order."""
    data = [
        {"code": service.code, "name": service.name, "description": service.description}
        for service in SERVICES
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
    """Handle POST /api/leads/: validate, then e-mail the team.

    Nothing is stored: the e-mail is the record.

    Args:
        request: The incoming request (JSON body, CSRF header).

    Returns:
        201 when the e-mail was sent (or the honeypot was filled), 400 with the
        field errors, 429 past the rate limit, and 503 when the provider
        failed, so the visitor can send again.
    """
    data, error_response = parse_json_body(request)
    if error_response is not None:
        return error_response
    assert data is not None

    allowed, retry_after = check_rate_limit(request, "leads", settings.RATE_LIMIT_LEADS)
    if not allowed:
        return JsonResponse(
            {"error": "Muitas tentativas. Tente novamente mais tarde."},
            status=429,
            headers={"Retry-After": str(retry_after)},
        )

    if data.get("website"):
        return json_created(SUCCESS_MESSAGE)

    form = LeadForm(data)
    if not form.is_valid():
        return json_error(
            400,
            "Verifique os campos do formulário.",
            fields={
                field: [str(error) for error in errors] for field, errors in form.errors.items()
            },
        )

    if not notifications.send_lead_email(form.cleaned_data, received_at=timezone.now()):
        return json_error(503, SEND_FAILED_MESSAGE)
    return json_created(SUCCESS_MESSAGE)


@require_GET
@cache_page(300)
def privacy_policy(request: HttpRequest) -> JsonResponse:
    """Handle GET /api/privacy-policy/: the policy page content.

    The Markdown file in ``docs/`` is the single source of the text; the
    response carries the published version stamp and the raw rendered HTML
    for the SPA page. The draft header and the internal appendix are never
    served: the text starts after the first horizontal rule and ends at the
    public-content marker.

    Args:
        request: The incoming request.

    Returns:
        The version and HTML, or 500 when the policy file cannot be read.
    """
    try:
        source = POLICY_SOURCE.read_text(encoding="utf-8")
    except OSError:
        return JsonResponse({"error": "Política indisponível."}, status=500)
    content = source
    separator = "\n---\n"
    if PUBLIC_CONTENT_END in content:
        content = content.split(PUBLIC_CONTENT_END, 1)[0]
        # The published policy may or may not still carry the old draft banner
        # before the first horizontal rule. The marker is authoritative; the
        # separator only removes a draft header when it appears before it.
        if separator in content:
            content = content.split(separator, 1)[1]
    elif separator in content:
        content = content.split(separator, 1)[1]
    html = md_lib.markdown(content, extensions=["tables", "fenced_code"], output_format="html")
    response = JsonResponse({"version": settings.PRIVACY_POLICY_VERSION, "html": html})
    response["Cache-Control"] = "public, max-age=300"
    return response
