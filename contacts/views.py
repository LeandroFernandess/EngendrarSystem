"""Write APIs: /api/csrf/, /api/contact/ (RF-08) and /api/whatsapp/ (RF-09).

Standard responses of section 7.5: 201 created, 400 field errors, 403 CSRF,
405 wrong method, 413 body > 16 KiB, 415 wrong content type, 429 rate limit
with Retry-After, 500 generic. The honeypot returns the identical success
body without persisting or sending anything (RF-08).
"""

import re
from urllib.parse import quote

from django.conf import settings
from django.db import transaction
from django.http import HttpResponse, JsonResponse
from django.shortcuts import redirect
from django.views.decorators.csrf import csrf_exempt, ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_http_methods

from base.client_ip import get_client_ip, hash_ip
from base.http import json_created, json_error, parse_json_body
from base.ratelimit import check_rate_limit
from contacts import notifications
from contacts.forms import ContactForm
from contacts.models import ContactMessage

SUCCESS_MESSAGE = "Mensagem enviada. Responderemos em breve."

WHATSAPP_HOST = "https://wa.me"
WHATSAPP_MIN_DIGITS = 10
WHATSAPP_MAX_DIGITS = 15
# Closed list of server-side messages (RF-09): nothing typed in a form is
# ever included in the redirect URL.
WHATSAPP_MESSAGES = {
    "geral": "Olá, gostaria de solicitar um orçamento!",
    "contato": "Olá, gostaria de solicitar um orçamento!",
    "seja-cliente": (
        "Olá! Quero ser cliente da Engendrar e gostaria de conversar sobre uma demanda."
    ),
}


@require_GET
@ensure_csrf_cookie
def csrf_token(request):
    """GET /api/csrf/ — 204 with the csrftoken cookie (section 7.5)."""
    return HttpResponse(status=204)


@require_http_methods(["POST"])
def contact_create(request):
    """POST /api/contact/ — validate, persist, then notify (RF-08, RF-11)."""
    data, error_response = parse_json_body(request)
    if error_response is not None:
        return error_response
    assert data is not None

    # Honeypot: identical success, nothing recorded, nothing sent (RF-08).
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
            fields={field: list(errors) for field, errors in form.errors.items()},
        )

    message = ContactMessage.objects.create(
        company=form.cleaned_data["company"],
        phone=form.cleaned_data["phone"],
        email=form.cleaned_data["email"],
        message=form.cleaned_data["message"],
        source_ip_hash=hash_ip(get_client_ip(request)),
    )
    # Persist first, send after commit (RF-08, RF-11, D-06).
    transaction.on_commit(lambda: notifications.send_notification(message))
    return json_created(SUCCESS_MESSAGE)


@csrf_exempt
@require_http_methods(["GET", "HEAD"])
def whatsapp_redirect(request):
    """GET /api/whatsapp/?origem= — 302 to wa.me, number never in HTML (RF-09)."""
    digits = re.sub(r"\D+", "", settings.WHATSAPP_NUMBER)
    if not (WHATSAPP_MIN_DIGITS <= len(digits) <= WHATSAPP_MAX_DIGITS):
        # 500 with a generic message that never reveals the value (RF-09).
        return JsonResponse({"error": "Serviço temporariamente indisponível."}, status=500)
    origin = request.GET.get("origem", "geral")
    text = WHATSAPP_MESSAGES.get(origin, WHATSAPP_MESSAGES["geral"])
    response = redirect(f"{WHATSAPP_HOST}/{digits}?text={quote(text)}", permanent=False)
    response["Cache-Control"] = "no-store"
    return response
