"""Admin for leads (RF-12).

List, filters, search, read-only submitted data, internal notes, status
actions, notification re-send and LGPD anonymization.
"""

from typing import Any

from django import forms
from django.contrib import admin
from django.contrib.auth.models import PermissionsMixin
from django.core.exceptions import PermissionDenied
from django.db.models import QuerySet
from django.http import HttpRequest, HttpResponse
from django.utils import timezone
from django.utils.translation import gettext_lazy as _

from leads import notifications
from leads.models import Lead, Status
from leads.services import anonymize_lead


def _is_superuser(request: HttpRequest) -> bool:
    """Check whether the logged-in user is a superuser (anonymous users never are)."""
    user = request.user
    return isinstance(user, PermissionsMixin) and user.is_superuser


class LeadAdminForm(forms.ModelForm[Lead]):
    """Admin form: the submitted data is read-only (RF-12)."""

    class Meta:
        """Only the team fields are editable."""

        model = Lead
        fields = ("status", "internal_notes")


@admin.register(Lead)
class LeadAdmin(admin.ModelAdmin[Lead]):
    """Leads for the Comercial team: triage, status and LGPD actions."""

    list_display = (
        "legal_name",
        "formatted_cnpj",
        "contact_name",
        "city_state",
        "segment",
        "status",
        "created_at",
        "notified_bad",
    )
    list_filter = (
        "status",
        "segment",
        "state",
        "demand_type",
        "desired_deadline",
        "referral_source",
    )
    search_fields = ("legal_name", "trade_name", "cnpj", "contact_name", "email")
    date_hierarchy = "created_at"
    actions = ("resend_notification", "anonymize_personal_data", "mark_contacting")
    # RF-12: submitted data is read-only; only status and internal notes are
    # editable. Exclusion is limited to superusers (has_delete_permission).
    form = LeadAdminForm

    @admin.display(description="CNPJ")
    def formatted_cnpj(self, lead: Lead) -> str:
        """Return the CNPJ with its mask (``AA.AAA.AAA/AAAA-DV``)."""
        c = lead.cnpj
        return f"{c[:2]}.{c[2:5]}.{c[5:8]}/{c[8:12]}-{c[12:]}"

    @admin.display(description="Cidade/UF")
    def city_state(self, lead: Lead) -> str:
        """Return the city and state for a single column."""
        return f"{lead.city}/{lead.state}"

    @admin.display(description="Notificação", boolean=True)
    def notified_bad(self, lead: Lead) -> bool:
        """Check whether the team notification was delivered (shown as an icon)."""
        return lead.notified_at is not None

    def save_model(
        self, request: HttpRequest, obj: Lead, form: forms.ModelForm[Lead], change: bool
    ) -> None:
        """Track the status change (RF-12: ``status_changed_at``)."""
        if change:
            previous = Lead.objects.get(pk=obj.pk)
            if previous.status != obj.status:
                obj.status_changed_at = timezone.now()
        super().save_model(request, obj, form, change)

    def has_delete_permission(self, request: HttpRequest, obj: Lead | None = None) -> bool:
        """Allow deletion only to superusers (RF-12)."""
        return _is_superuser(request)

    def delete_view(self, request: HttpRequest, *args: Any, **kwargs: Any) -> HttpResponse:
        """Answer 403 to non-superusers who post to the delete URL directly (RF-12).

        Args:
            request: The admin request.
            *args: Positional arguments forwarded to Django.
            **kwargs: Keyword arguments forwarded to Django.

        Returns:
            Django's delete confirmation or redirect response.

        Raises:
            PermissionDenied: The user is not a superuser.
        """
        if not _is_superuser(request):
            raise PermissionDenied
        return super().delete_view(request, *args, **kwargs)

    @admin.action(description=_("Reenviar notificação"))
    def resend_notification(self, request: HttpRequest, queryset: QuerySet[Lead]) -> None:
        """Re-send the team notification of the selected leads."""
        sent = 0
        for lead in queryset:
            if notifications.send_notification(lead):
                sent += 1
        self.message_user(request, f"{sent} notificação(ões) reenviada(s).")

    @admin.action(description=_("Marcar como Em contato"))
    def mark_contacting(self, request: HttpRequest, queryset: QuerySet[Lead]) -> None:
        """Move the selected leads to "Em contato", stamping the change time."""
        updated = 0
        for lead in queryset.exclude(status=Status.CONTACTING):
            lead.status = Status.CONTACTING
            lead.status_changed_at = timezone.now()
            lead.save(update_fields=["status", "status_changed_at", "updated_at"])
            updated += 1
        self.message_user(request, f"{updated} lead(s) marcado(s) como Em contato.")

    @admin.action(description=_("Anonimizar dados pessoais"))
    def anonymize_personal_data(self, request: HttpRequest, queryset: QuerySet[Lead]) -> None:
        """Replace the personal data of the selected leads (LGPD, RF-12)."""
        anonymized = 0
        for lead in queryset:
            if lead.anonymized_at is None:
                anonymize_lead(lead)
                anonymized += 1
        self.message_user(request, f"{anonymized} lead(s) anonimizado(s).")
