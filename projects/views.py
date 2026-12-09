"""Read-only JSON API for published projects (RF-03, RF-04, section 7.5)."""

from django.http import HttpRequest, JsonResponse
from django.views.decorators.http import require_GET

from .models import Project, ProjectImage, image_dimensions


def _cover_payload(project: Project) -> dict[str, str | int | None]:
    """Serialize the project cover: URL, dimensions and alternative text."""
    width, height = image_dimensions(project.cover_image)
    return {
        "url": project.cover_image.url,
        "width": width,
        "height": height,
        "alt": project.cover_alt,
    }


def _image_payload(image: ProjectImage) -> dict[str, str | int | None]:
    """Serialize one gallery image: URL, dimensions and alternative text."""
    width, height = image_dimensions(image.image)
    return {
        "url": image.image.url,
        "width": width,
        "height": height,
        "alt": image.alt_text,
    }


@require_GET
def project_list(request: HttpRequest) -> JsonResponse:
    """Handle GET /api/projects/: the published projects in display order."""
    projects = Project.objects.filter(is_published=True).order_by("display_order", "title")
    data: list[dict[str, object]] = [
        {
            "slug": project.slug,
            "title": project.title,
            "summary": project.summary,
            "cover": _cover_payload(project),
            "model_url": project.model_url,
        }
        for project in projects
    ]
    response = JsonResponse(data, safe=False)
    response["Cache-Control"] = "public, max-age=300"
    return response


@require_GET
def project_detail(request: HttpRequest, slug: str) -> JsonResponse:
    """Handle GET /api/projects/{slug}/: the full detail; 404 if unpublished or unknown."""
    try:
        project = Project.objects.prefetch_related("images").get(slug=slug, is_published=True)
    except Project.DoesNotExist:
        return JsonResponse({"error": "Projeto não encontrado."}, status=404)
    data = {
        "slug": project.slug,
        "title": project.title,
        "summary": project.summary,
        "technical": project.technical,
        "solves": project.solves,
        "description": project.description,
        "cover": _cover_payload(project),
        "model_url": project.model_url,
        "images": [_image_payload(image) for image in project.images.all()],
    }
    response = JsonResponse(data)
    response["Cache-Control"] = "public, max-age=300"
    return response
