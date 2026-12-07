"""Admin for leads (RF-12): list, filters, search, read-only submitted data,
internal notes, status actions, notification re-send and LGPD anonymization.
"""

from django import forms
from django.contrib import admin
from django.utils import timezone
from django.utils.translation import gettext_lazy as _

from leads import notifications
from leads.models import Lead


class LeadAdminForm(forms.ModelForm):
    """Admin form: the submitted data is read-only (RF-12)."""

    class Meta:
        model = Lead
        fields = ("status", "internal_notes")


@admin.register(Lead)
class LeadAdmin(admin.ModelAdmin):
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
        c = lead.cnpj
        return f"{c[:2]}.{c[2:5]}.{c[5:8]}/{c[8:12]}-{c[12:]}"

    @admin.display(description="Cidade/UF")
    def city_state(self, lead: Lead) -> str:
        return f"{lead.city}/{lead.state}"

    @admin.display(description="Notificação", boolean=True)
    def notified_bad(self, lead: Lead) -> bool:
        return lead.notified_at is not None

    def save_model(self, request, obj: Lead, form, change):
        """Track the status change (RF-12: ``status_changed_at``)."""
        if change:
            previous = Lead.objects.get(pk=obj.pk)
            if previous.status != obj.status:
                obj.status_changed_at = timezone.now()
        super().save_model(request, obj, form, change)

    def has_delete_permission(self, request, obj=None) -> bool:
        """Exclusion is only for superusers (RF-12)."""
        return request.user.is_superuser

    def delete_view(self, request, *args, **kwargs):
        """Direct POST to the delete URL by non-superusers is 403 (RF-12)."""
        if not request.user.is_superuser:
            from django.core.exceptions import PermissionDenied

            raise PermissionDenied
        return super().delete_view(request, *args, **kwargs)

    @admin.action(description=_("Reenviar notificação"))
    def resend_notification(self, request, queryset):
        sent = 0
        for lead in queryset:
            if notifications.send_notification(lead):
                sent += 1
        self.message_user(request, f"{sent} notificação(ões) reenviada(s).")

    @admin.action(description=_("Marcar como Em contato"))
    def mark_contacting(self, request, queryset):
        updated = 0
        for lead in queryset:
            if lead.status != Lead.Status.CONTACTING:
                lead.status = Lead.Status.CONTACTING
                lead.status_changed_at = timezone.now()
                lead.save(update_fields=["status", "status_changed_at", "updated_at"])
                updated += 1
        self.message_user(request, f"{updated} lead(s) marcado(s) como Em contato.")

    @admin.action(description=_("Anonimizar dados pessoais"))
    def anonymize_personal_data(self, request, queryset):
        from leads.services import anonymize_lead

        anonymized = 0
        for lead in queryset:
            if lead.anonymized_at is None:
                anonymize_lead(lead)
                anonymized += 1
        self.message_user(request, f"{anonymized} lead(s) anonimizado(s).")
