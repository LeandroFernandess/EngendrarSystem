"""SPA shell routes, per-route SEO and 404 behaviour (RF-01, RNF-09)."""

from django.conf import settings
from django.core.files.base import ContentFile
from django.test import TestCase

from projects.models import Project
from projects.tests.helpers import image_bytes

SITE_URL = settings.SITE_URL

ROUTES = {
    "/": ("Projetos que conectam ideias à fabricação", "Apoio técnico externo"),
    "/projetos": ("Projetos mecânicos", "modelos 3D interativos"),
    "/central-tecnica": ("Central técnica", "Em desenvolvimento"),
    "/seja-cliente": ("Seja um cliente", "1 dia útil"),
    "/politica-de-privacidade": ("Política de Privacidade", "LGPD"),
}


class SpaShellSeoTests(TestCase):
    """SPA shell routes with per-route SEO and 404 (RF-01, RNF-09)."""

    def test_each_public_route_serves_seo_metadata(self):
        """Each public route serves SEO metadata."""
        for route, (title_fragment, description_fragment) in ROUTES.items():
            with self.subTest(route=route):
                response = self.client.get(route)
                self.assertEqual(response.status_code, 200)
                self.assertContains(response, "<title>")
                self.assertContains(response, title_fragment)
                self.assertContains(response, 'meta name="description"')
                self.assertContains(response, description_fragment)
                self.assertContains(response, f'rel="canonical" href="{SITE_URL}{route}"')
                self.assertContains(response, f'property="og:url" content="{SITE_URL}{route}"')
                self.assertContains(response, 'property="og:locale" content="pt_BR"')

    def test_published_project_slug_serves_shell(self):
        """Published project slug serves shell."""
        project = Project.objects.create(
            title="Pórtico de Elevação",
            slug="portico-de-elevacao",
            summary="Resumo.",
            technical="Técnico.",
            solves="Resolve.",
            description="Descrição.",
            cover_alt="Pórtico — imagem 1",
            display_order=1,
            is_published=True,
        )
        project.cover_image.save("cover.jpg", ContentFile(image_bytes()), save=True)
        response = self.client.get("/projetos/portico-de-elevacao")
        self.assertEqual(response.status_code, 200)
        self.assertContains(
            response,
            f'rel="canonical" href="{SITE_URL}/projetos/portico-de-elevacao"',
        )

    def test_unknown_project_slug_returns_404_with_shell(self):
        """Unknown project slug returns 404 with shell."""
        response = self.client.get("/projetos/portico-de-elevacao")
        self.assertEqual(response.status_code, 404)
        self.assertContains(response, 'id="root"', status_code=404)

    def test_unknown_route_returns_404_with_shell(self):
        """Unknown route returns 404 with shell."""
        response = self.client.get("/rota-inexistente")
        self.assertEqual(response.status_code, 404)
        self.assertContains(response, 'id="root"', status_code=404)
        self.assertContains(response, "Página não encontrada", status_code=404)
        self.assertContains(response, 'name="robots" content="noindex"', status_code=404)
