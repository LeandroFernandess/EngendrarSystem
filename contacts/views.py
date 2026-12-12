"""Write APIs: /api/csrf/, /api/contact/ (RF-08) and /api/whatsapp/ (RF-09).

Standard responses of section 7.5: 201 created, 400 field errors, 403 CSRF,
405 wrong method, 413 body > 16 KiB, 415 wrong content type, 429 rate limit
with Retry-After, 503 when the e-mail could not be sent. Nothing is stored:
the e-mail is the record. The honeypot returns the identical success body
without sending anything (RF-08).
"""

import re
from urllib.parse import quote

from django.conf import settings
from django.http import HttpRequest, HttpResponse, JsonResponse
from django.shortcuts import redirect
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt, ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_http_methods

from base.http import json_created, json_error, parse_json_body
from base.ratelimit import check_rate_limit
from contacts import notifications
from contacts.forms import ContactForm

SUCCESS_MESSAGE = "Mensagem enviada. Responderemos em breve."
SEND_FAILED_MESSAGE = (
    "Não conseguimos enviar sua mensagem agora. Tente de novo em alguns minutos "
    "ou fale com a gente pelo WhatsApp."
)

WHATSAPP_HOST = "https://wa.me"
WHATSAPP_MIN_DIGITS = 10
WHATSAPP_MAX_DIGITS = 15
WHATSAPP_MESSAGES = {
    "geral": "Olá, gostaria de solicitar um orçamento!",
    "contato": "Olá, gostaria de solicitar um orçamento!",
    "seja-cliente": (
        "Olá! Quero ser cliente da Engendrar e gostaria de conversar sobre uma demanda."
    ),
}


@require_GET
@ensure_csrf_cookie
def csrf_token(request: HttpRequest) -> HttpResponse:
    """Handle GET /api/csrf/: answer 204 with the csrftoken cookie (section 7.5)."""
    return HttpResponse(status=204)


@require_http_methods(["POST"])
def contact_create(request: HttpRequest) -> HttpResponse:
    """Handle POST /api/contact/: validate, then e-mail the team (RF-08, RF-11)."""
    data, error_response = parse_json_body(request)
    if error_response is not None:
        return error_response
    assert data is not None

    if data.get("website"):
        return json_created(SUCCESS_MESSAGE)

    allowed, retry_after = check_rate_limit(request, "contact", settings.RATE_LIMIT_CONTACT)
    if not allowed:
        return JsonResponse(
            {"error": "Muitas tentativas. Tente novamente mais tarde."},
            status=429,
            headers={"Retry-After": str(retry_after)},
        )

    form = ContactForm(data)
    if not form.is_valid():
        return json_error(
            400,
            "Verifique os campos do formulário.",
            fields={
                field: [str(error) for error in errors] for field, errors in form.errors.items()
            },
        )

    if not notifications.send_contact_email(form.cleaned_data, received_at=timezone.now()):
        return json_error(503, SEND_FAILED_MESSAGE)
    return json_created(SUCCESS_MESSAGE)


@csrf_exempt
@require_http_methods(["GET", "HEAD"])
def whatsapp_redirect(request: HttpRequest) -> HttpResponse:
    """Handle GET /api/whatsapp/?origem=: redirect to wa.me; no number in HTML (RF-09)."""
    digits = re.sub(r"\D+", "", settings.WHATSAPP_NUMBER)
    if not (WHATSAPP_MIN_DIGITS <= len(digits) <= WHATSAPP_MAX_DIGITS):
        return JsonResponse({"error": "Serviço temporariamente indisponível."}, status=500)
    origin = request.GET.get("origem", "geral")
    text = WHATSAPP_MESSAGES.get(origin, WHATSAPP_MESSAGES["geral"])
    response = redirect(f"{WHATSAPP_HOST}/{digits}?text={quote(text)}", permanent=False)
    response["Cache-Control"] = "no-store"
    return response
