"""Contact messages received by the public form (RF-08, RF-11).

The record is persisted **before** the e-mail is sent; ``notified_at``
stays null when the SMTP provider fails and the Admin action or the
``resend_pending_notifications`` command can retry (RF-11). Retention is
handled by ``anonymize_expired_records`` (Sprint 6, RNF-08).
"""

from django.db import models

from base.models import TimeStampedModel


class ContactMessage(TimeStampedModel):
    """A message sent by the /contato form (RF-08)."""

    company = models.CharField("Empresa / Pessoa física", max_length=120)
    phone = models.CharField("Telefone", max_length=11)
    email = models.EmailField("E-mail", max_length=254)
    message = models.TextField("Sua necessidade", max_length=500)
    handled = models.BooleanField(
        "Atendido",
        default=False,
        help_text="Marque quando a mensagem for tratada pela equipe.",
    )
    notified_at = models.DateTimeField(
        "Notificado em",
        null=True,
        blank=True,
        help_text="Momento do envio bem-sucedido do e-mail para a equipe.",
    )
    anonymized_at = models.DateTimeField(
        "Anonimizado em",
        null=True,
        blank=True,
        help_text="Retenção expirada e dados pessoais anonimizados (RNF-08).",
    )
    source_ip_hash = models.CharField(
        "IP (hash)", max_length=64, help_text="SHA-256 do IP com sal (RNF-08)."
    )

    class Meta(TimeStampedModel.Meta):
        """Newest first; Portuguese names in the Admin."""

        ordering = ("-created_at",)
        verbose_name = "Mensagem de contato"
        verbose_name_plural = "Mensagens de contato"

    def __str__(self) -> str:
        """Return the company and e-mail, as listed in the Admin."""
        return f"{self.company} ({self.email})"
