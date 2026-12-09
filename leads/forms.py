"""Lead form with every rule of the RF-10 table (server is the source of truth).

Error messages in pt-BR mirror the front-end validation (``lib/leadValidation.ts``).
The honeypot field ``website`` returns an identical success without persisting.
"""

import re
from collections.abc import Mapping
from typing import Any, cast

from django import forms

from base import validators
from leads.models import (
    UF,
    DemandType,
    DesiredDeadline,
    ReferralSource,
    Segment,
    Service,
)

CONTACT_NAME_LETTER_RE = re.compile(r"[A-Za-zÀ-ÖØ-öø-ÿ]")
CITY_RE = re.compile(r"^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ' -]*$")
PHONE_DDD_RE = re.compile(r"^([1-9][1-9])")


class LeadForm(forms.Form):
    """Fields and validations of the /seja-cliente form (RF-10)."""

    cnpj = forms.CharField(required=True, max_length=18)
    legal_name = forms.CharField(required=True, max_length=150)
    trade_name = forms.CharField(required=False, max_length=150)
    contact_name = forms.CharField(required=True, max_length=120)
    job_title = forms.CharField(required=False, max_length=80)
    email = forms.CharField(required=True, max_length=254)
    phone = forms.CharField(required=True, max_length=20)
    city = forms.CharField(required=True, max_length=80)
    state = forms.ChoiceField(required=True, choices=UF.choices)
    segment = forms.ChoiceField(required=True, choices=Segment.choices)
    segment_other = forms.CharField(required=False, max_length=80)
    services = forms.MultipleChoiceField(required=False)
    demand_type = forms.ChoiceField(required=True, choices=DemandType.choices)
    desired_deadline = forms.ChoiceField(required=True, choices=DesiredDeadline.choices)
    description = forms.CharField(required=True, min_length=20, max_length=2000)
    referral_source = forms.ChoiceField(required=False, choices=ReferralSource.choices)
    privacy_consent = forms.BooleanField(required=True)
    # Honeypot: real users never fill this (hidden field, RF-10).
    website = forms.CharField(required=False)

    def __init__(self, data: Mapping[str, Any] | None = None, **kwargs: Any) -> None:
        """Bind the data and load the choices of the active services.

        Args:
            data: Submitted values (the parsed JSON body).
            **kwargs: Other ``forms.Form`` arguments.
        """
        super().__init__(data, **kwargs)
        services_field = cast(forms.MultipleChoiceField, self.fields["services"])
        services_field.choices = [
            (service.code, service.name)
            for service in Service.objects.filter(is_active=True).order_by("display_order", "name")
        ]

    def clean_cnpj(self) -> str:
        """Validate the CNPJ check digits and store it without the mask."""
        valid, _ = validators.validate_cnpj_alphanumeric(self.cleaned_data["cnpj"])
        if not valid:
            raise forms.ValidationError("CNPJ inválido.")
        return validators.normalize_cnpj(self.cleaned_data["cnpj"])

    def clean_legal_name(self) -> str:
        """Validate the legal name: two or more characters, no control characters."""
        legal_name = self.cleaned_data["legal_name"].strip()
        if len(legal_name) < 2 or validators.has_control_chars(legal_name):
            raise forms.ValidationError("Informe a razão social da empresa.")
        return legal_name

    def clean_trade_name(self) -> str:
        """Trim the optional trade name and reject control characters."""
        trade_name = self.cleaned_data.get("trade_name", "").strip()
        if validators.has_control_chars(trade_name):
            raise forms.ValidationError("Nome fantasia inválido.")
        return trade_name

    def clean_contact_name(self) -> str:
        """Validate the contact person: two or more characters, with a letter."""
        name = self.cleaned_data["contact_name"].strip()
        if (
            len(name) < 2
            or validators.has_control_chars(name)
            or not CONTACT_NAME_LETTER_RE.search(name)
        ):
            raise forms.ValidationError("Informe o nome do responsável.")
        return name

    def clean_job_title(self) -> str:
        """Trim the optional job title and reject control characters."""
        job_title = self.cleaned_data.get("job_title", "").strip()
        if validators.has_control_chars(job_title):
            raise forms.ValidationError("Cargo inválido.")
        return job_title

    def clean_email(self) -> str:
        """Validate a non-disposable e-mail and store it in lowercase."""
        valid, error = validators.validate_contact_email(self.cleaned_data["email"])
        if not valid:
            raise forms.ValidationError(error)
        return self.cleaned_data["email"].strip().lower()

    def clean_phone(self) -> str:
        """Validate the phone digits and area code; 11 digits must be a mobile number."""
        digits = validators.only_digits(self.cleaned_data["phone"])
        valid, error = validators.validate_phone_digits(digits)
        if not valid:
            raise forms.ValidationError(error)
        ddd = PHONE_DDD_RE.match(digits)
        if not ddd:
            raise forms.ValidationError("DDD inválido.")
        if len(digits) == 11 and digits[2] != "9":
            raise forms.ValidationError("Telefone celular inválido (o 3º dígito deve ser 9).")
        return digits

    def clean_city(self) -> str:
        """Validate a city name of 2 to 80 letters, spaces, apostrophes or hyphens."""
        city = self.cleaned_data["city"].strip()
        if len(city) < 2 or len(city) > 80 or not CITY_RE.match(city):
            raise forms.ValidationError("Informe uma cidade válida.")
        return city

    def clean_segment_other(self) -> str:
        """Trim the free-text segment and reject control characters."""
        segment_other = self.cleaned_data.get("segment_other", "").strip()
        if validators.has_control_chars(segment_other):
            raise forms.ValidationError("Segmento inválido.")
        return segment_other

    def clean_services(self) -> list[str]:
        """Require at least one active service code."""
        services = self.cleaned_data.get("services", [])
        if not services:
            raise forms.ValidationError("Selecione ao menos um serviço de interesse.")
        return services

    def clean(self) -> dict[str, Any]:
        """Apply cross-field rules: "Outro" needs a description and consent is required."""
        cleaned = super().clean() or self.cleaned_data
        segment = cleaned.get("segment")
        segment_other = cleaned.get("segment_other", "")
        if segment == Segment.OTHER and len(segment_other) < 2:
            self.add_error("segment_other", "Descreva o segmento da empresa.")
        if not cleaned.get("privacy_consent"):
            self.add_error(
                "privacy_consent",
                "É necessário concordar com a Política de Privacidade.",
            )
        return cleaned
