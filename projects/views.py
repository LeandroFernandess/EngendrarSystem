"""Read-only JSON API for the portfolio projects (RF-03, RF-04, section 7.5)."""

from django.http import HttpRequest, JsonResponse
from django.views.decorators.http import require_GET

from .catalog import find_project, image_payload, load_catalog, model_url


@require_GET
def project_list(request: HttpRequest) -> JsonResponse:
    """Handle GET /api/projects/: the catalog projects in display order."""
    data: list[dict[str, object]] = [
        {
            "slug": project["slug"],
            "title": project["title"],
            "summary": project["summary"],
            "cover": image_payload(project["cover"]),
            "model_url": model_url(project),
        }
        for project in load_catalog()
    ]
    response = JsonResponse(data, safe=False)
    response["Cache-Control"] = "public, max-age=300"
    return response


@require_GET
def project_detail(request: HttpRequest, slug: str) -> JsonResponse:
    """Handle GET /api/projects/{slug}/: the full detail; 404 for an unknown slug."""
    project = find_project(slug)
    if project is None:
        return JsonResponse({"error": "Projeto não encontrado."}, status=404)
    data = {
        "slug": project["slug"],
        "title": project["title"],
        "summary": project["summary"],
        "technical": project["technical"],
        "solves": project["solves"],
        "description": project["description"],
        "cover": image_payload(project["cover"]),
        "model_url": model_url(project),
        "images": [image_payload(image) for image in project["images"]],
    }
    response = JsonResponse(data)
    response["Cache-Control"] = "public, max-age=300"
    return response
