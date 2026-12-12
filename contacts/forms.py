"""Contact form with the exact rules of RF-08 (server is the source of truth).

Error messages match the portfolio ``contact-validation.js`` contract in
pt-BR; the honeypot field ``website`` is part of the form so the view can
return the identical success body without sending anything.
"""

from django import forms

from base import validators


class ContactForm(forms.Form):
    """Contract of ``POST /api/contact/`` (RF-08, section 7.5).

    The public page is ``/seja-cliente``; ``/contato`` redirects there. This
    endpoint remains for embedded forms and keeps the same server rules.
    """

    company = forms.CharField(required=True, max_length=120)
    phone = forms.CharField(required=True, max_length=20)
    email = forms.CharField(required=True, max_length=254)
    message = forms.CharField(required=True, min_length=5, max_length=500)
    website = forms.CharField(required=False)

    def clean_company(self) -> str:
        """Validate the company or person name: two or more characters, no control chars."""
        company = self.cleaned_data["company"].strip()
        if len(company) < 2 or validators.has_control_chars(company):
            raise forms.ValidationError("Informe uma empresa ou nome válido.")
        return company

    def clean_phone(self) -> str:
        """Reduce the phone to its digits: 10 or 11, with a valid area code."""
        digits = validators.only_digits(self.cleaned_data["phone"])
        valid, error = validators.validate_phone_digits(digits)
        if not valid:
            raise forms.ValidationError(error)
        return digits

    def clean_email(self) -> str:
        """Validate a non-disposable e-mail and store it in lowercase."""
        valid, error = validators.validate_contact_email(self.cleaned_data["email"])
        if not valid:
            raise forms.ValidationError(error)
        return self.cleaned_data["email"].strip().lower()

    def clean_message(self) -> str:
        """Trim the message and check it has 5 characters up to the RF-08 maximum."""
        message = self.cleaned_data["message"].strip()
        if not message or len(message) < 5 or len(message) > validators.CONTACT_MESSAGE_MAX:
            raise forms.ValidationError(
                f"Mensagem inválida (máximo {validators.CONTACT_MESSAGE_MAX} caracteres)."
            )
        return message
