"""Contacts app: public contact form (RF-08), WhatsApp redirect (RF-09),
e-mail notifications (RF-11)."""

from django.apps import AppConfig


class ContactsConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "contacts"
    verbose_name = "Contatos"
