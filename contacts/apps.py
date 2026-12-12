"""Contacts app configuration.

Public contact form (RF-08), WhatsApp redirect (RF-09),
e-mail notifications (RF-11).
"""

from django.apps import AppConfig


class ContactsConfig(AppConfig):
    """Registers the contacts app: contact form, WhatsApp and notifications."""

    name = "contacts"
    verbose_name = "Contatos"
