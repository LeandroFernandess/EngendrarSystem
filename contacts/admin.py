"""Admin for contact messages (RF-11, RF-12 partial — full lead admin is S6)."""

from django.contrib import admin
from django.db.models import QuerySet
from django.http import HttpRequest
from django.utils.translation import gettext_lazy as _

from contacts import notifications
from contacts.models import ContactMessage


@admin.register(ContactMessage)
class ContactMessageAdmin(admin.ModelAdmin[ContactMessage]):
    """Contact messages: read-only submitted data, "handled" flag and re-send."""

    list_display = (
        "company",
        "email",
        "phone",
        "handled",
        "notified_at",
        "created_at",
    )
    list_filter = ("handled", "notified_at")
    search_fields = ("company", "email", "message")
    date_hierarchy = "created_at"
    actions = ("resend_notification",)
    readonly_fields = (
        "company",
        "phone",
        "email",
        "message",
        "source_ip_hash",
        "notified_at",
        "source_ip_hash",
        "created_at",
        "updated_at",
    )
    list_editable = ("handled",)

    @admin.action(description=_("Reenviar notificação"))
    def resend_notification(self, request: HttpRequest, queryset: QuerySet[ContactMessage]) -> None:
        """Re-send the team notification of the selected messages."""
        sent = 0
        for message in queryset:
            if notifications.send_notification(message):
                sent += 1
        self.message_user(request, f"{sent} notificação(ões) reenviada(s).")
