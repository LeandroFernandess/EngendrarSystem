"""Leads app models: services offered and client leads (RF-02, RF-10)."""

from django.db import models

from base.models import TimeStampedModel


class Status(models.TextChoices):
    """Lead pipeline status, managed by the Comercial team (RF-12)."""

    NEW = "new", "Novo"
    CONTACTING = "contacting", "Em contato"
    PROPOSAL_SENT = "proposal_sent", "Proposta enviada"
    CONVERTED = "converted", "Convertido"
    DISCARDED = "discarded", "Descartado"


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


class Service(TimeStampedModel):
    """One of the official services offered (PRD table 1.2, seeded by migration)."""

    code = models.CharField("código", max_length=40, unique=True)
    name = models.CharField("nome", max_length=120)
    description = models.TextField("descrição", blank=True)
    is_active = models.BooleanField("ativo", default=True)
    display_order = models.PositiveIntegerField("ordem de exibição", default=0)

    class Meta(TimeStampedModel.Meta):
        """Listed in display order; Portuguese names in the Admin."""

        ordering = ("display_order", "name")
        verbose_name = "serviço"
        verbose_name_plural = "serviços"

    def __str__(self) -> str:
        """Return the service name."""
        return self.name


class Lead(TimeStampedModel):
    """A client request from the "Seja um cliente" form (RF-10).

    Personal data is retained for ``LEAD_RETENTION_DAYS`` (default 730) and
    anonymized by ``anonymize_expired_records`` / the Admin action (RNF-08).
    The stored IP is a salted hash only.
    """

    cnpj = models.CharField("CNPJ", max_length=14, db_index=True)
    legal_name = models.CharField("Razão social", max_length=150)
    trade_name = models.CharField("Nome fantasia", max_length=150, blank=True)
    contact_name = models.CharField("Nome do responsável", max_length=120)
    job_title = models.CharField("Cargo", max_length=80, blank=True)
    email = models.EmailField("E-mail corporativo", max_length=254)
    phone = models.CharField("Telefone/WhatsApp", max_length=11)
    city = models.CharField("Cidade", max_length=80)
    state = models.CharField("UF", max_length=2, choices=UF.choices)
    segment = models.CharField("Segmento", max_length=30, choices=Segment.choices)
    segment_other = models.CharField("Qual segmento?", max_length=80, blank=True)
    services = models.ManyToManyField(
        Service,
        verbose_name="Serviços de interesse",
        related_name="leads",
        blank=True,
    )
    demand_type = models.CharField("Tipo de demanda", max_length=20, choices=DemandType.choices)
    desired_deadline = models.CharField(
        "Prazo desejado", max_length=20, choices=DesiredDeadline.choices
    )
    description = models.TextField("Descrição da necessidade", max_length=2000)
    referral_source = models.CharField(
        "Como conheceu a Engendrar",
        max_length=20,
        choices=ReferralSource.choices,
        blank=True,
    )

    status = models.CharField(
        "Status", max_length=20, choices=Status.choices, default=Status.NEW, db_index=True
    )
    status_changed_at = models.DateTimeField("Status alterado em", null=True, blank=True)
    internal_notes = models.TextField(
        "Notas internas", blank=True, help_text="Uso da equipe comercial."
    )

    privacy_consent_at = models.DateTimeField("Consentimento em", null=True, blank=True)
    privacy_policy_version = models.CharField(
        "Versão da política aceita", max_length=40, default=""
    )
    source_ip_hash = models.CharField(
        "IP (hash)", max_length=64, help_text="SHA-256 do IP com sal (RNF-08)."
    )
    notified_at = models.DateTimeField(
        "Notificado em",
        null=True,
        blank=True,
        help_text="Momento do envio bem-sucedido do e-mail para a equipe.",
    )
    anonymized_at = models.DateTimeField("Anonimizado em", null=True, blank=True)

    class Meta(TimeStampedModel.Meta):
        """Newest first, the "Outro" segment rule and the triage indexes."""

        ordering = ("-created_at",)
        verbose_name = "lead"
        verbose_name_plural = "leads"
        constraints = [
            models.CheckConstraint(
                condition=models.Q(
                    ~models.Q(segment=Segment.OTHER) | (models.Q(segment_other__regex=r"^\S{2,}"))
                ),
                name="lead_segment_other_required_when_other",
            ),
        ]
        indexes = [
            models.Index(fields=["status", "-created_at"]),
            models.Index(fields=["city", "state"]),
        ]

    def __str__(self) -> str:
        """Return the legal name and CNPJ, as listed in the Admin."""
        return f"{self.legal_name} ({self.cnpj})"
