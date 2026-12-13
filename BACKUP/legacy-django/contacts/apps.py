"""Contacts app configuration.

Public contact form , WhatsApp redirect ,
e-mail notifications.
"""

from django.apps import AppConfig


class ContactsConfig(AppConfig):
    """Registers the contacts app: contact form, WhatsApp and notifications."""

    name = "contacts"
    verbose_name = "Contatos"
