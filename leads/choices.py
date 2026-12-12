"""Choices of the "Seja um cliente" form (RF-10).

Plain enums: the site has no database, the values only validate the form and
label the e-mail sent to the team.
"""

from django.db import models


class UF(models.TextChoices):
    """The 27 federation units (RF-10)."""

    AC = "AC", "Acre"
    AL = "AL", "Alagoas"
    AP = "AP", "Amapá"
    AM = "AM", "Amazonas"
    BA = "BA", "Bahia"
    CE = "CE", "Ceará"
    DF = "DF", "Distrito Federal"
    ES = "ES", "Espírito Santo"
    GO = "GO", "Goiás"
    MA = "MA", "Maranhão"
    MT = "MT", "Mato Grosso"
    MS = "MS", "Mato Grosso do Sul"
    MG = "MG", "Minas Gerais"
    PA = "PA", "Pará"
    PB = "PB", "Paraíba"
    PR = "PR", "Paraná"
    PE = "PE", "Pernambuco"
    PI = "PI", "Piauí"
    RJ = "RJ", "Rio de Janeiro"
    RN = "RN", "Rio Grande do Norte"
    RS = "RS", "Rio Grande do Sul"
    RO = "RO", "Rondônia"
    RR = "RR", "Roraima"
    SC = "SC", "Santa Catarina"
    SP = "SP", "São Paulo"
    SE = "SE", "Sergipe"
    TO = "TO", "Tocantins"


class Segment(models.TextChoices):
    """Industry segment of the client company (RF-10)."""

    BOILERMAKING = "boilermaking", "Caldeiraria"
    METALWORKING = "metalworking", "Metalúrgica"
    MACHINING = "machining", "Usinagem"
    EQUIPMENT_MANUFACTURER = "equipment_manufacturer", "Fabricante de equipamentos"
    INDUSTRIAL_MAINTENANCE = "industrial_maintenance", "Manutenção industrial"
    INDUSTRY_OTHER = "industry_other", "Indústria — outro ramo"
    OTHER = "other", "Outro"


class DemandType(models.TextChoices):
    """One-off project or recurring support."""

    ONE_OFF = "one_off", "Pontual"
    RECURRING = "recurring", "Recorrente"


class DesiredDeadline(models.TextChoices):
    """Deadline the client expects for the first delivery."""

    URGENT = "urgent", "Até 15 dias"
    DAYS_30 = "days_30", "Até 30 dias"
    DAYS_60 = "days_60", "Até 60 dias"
    DAYS_90_PLUS = "days_90_plus", "90 dias ou mais"
    UNDEFINED = "undefined", "A definir"


class ReferralSource(models.TextChoices):
    """How the client heard about Engendrar (optional field)."""

    GOOGLE = "google", "Google"
    LINKEDIN = "linkedin", "LinkedIn"
    INSTAGRAM = "instagram", "Instagram"
    REFERRAL = "referral", "Indicação"
    EVENT = "event", "Evento/feira"
    PORTFOLIO = "portfolio", "Portfólio anterior"
    OTHER = "other", "Outro"
