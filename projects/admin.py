"""Admin for projects with a sortable gallery inline (RF-05).

Only users with ``projects.*`` permissions (group "Conteúdo") or
superusers reach this admin — Django's default model permissions.
"""

from django.contrib import admin

from .models import Project, ProjectImage


class ProjectImageInline(admin.TabularInline[ProjectImage, Project]):
    """Gallery images edited inside the project, in display order."""

    model = ProjectImage
    extra = 0
    fields = ("image", "alt_text", "display_order")
    ordering = ("display_order",)


@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin[Project]):
    """Projects for the Conteúdo group: publication, order and gallery."""

    list_display = ("title", "is_published", "display_order", "updated_at")
    list_editable = ("display_order",)
    list_filter = ("is_published",)
    search_fields = ("title", "summary")
    prepopulated_fields = {"slug": ("title",)}
    inlines = [ProjectImageInline]
    ordering = ("display_order",)
