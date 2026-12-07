"""Leads app models: services offered and client leads (RF-02, RF-10)."""

from django.db import models

from base.models import TimeStampedModel


class Service(TimeStampedModel):
    """One of the official services offered (PRD table 1.2, seeded by migration)."""

    code = models.CharField("código", max_length=40, unique=True)
    name = models.CharField("nome", max_length=120)
    description = models.TextField("descrição", blank=True)
    is_active = models.BooleanField("ativo", default=True)
    display_order = models.PositiveIntegerField("ordem de exibição", default=0)

    class Meta:
        ordering = ("display_order", "name")
        verbose_name = "serviço"
        verbose_name_plural = "serviços"

    def __str__(self) -> str:
        return self.name
