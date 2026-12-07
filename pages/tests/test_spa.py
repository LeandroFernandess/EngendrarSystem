"""SPA shell routes, per-route SEO and 404 behaviour (RF-01, RNF-09)."""

from django.conf import settings
from django.test import TestCase

SITE_URL = settings.SITE_URL

# route -> (title fragment, description fragment)
ROUTES = {
    "/": ("Projetos que conectam ideias à fabricação", "Apoio técnico externo"),
    "/projetos": ("Projetos mecânicos", "modelos 3D interativos"),
    "/central-tecnica": ("Central técnica", "Em desenvolvimento"),
    "/contato": ("Contato", "WhatsApp"),
    "/seja-cliente": ("Seja um cliente", "1 dia útil"),
    "/politica-de-privacidade": ("Política de Privacidade", "LGPD"),
}


class SpaShellSeoTests(TestCase):
    def test_each_public_route_serves_seo_metadata(self):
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

    def test_project_slug_route_serves_shell(self):
        response = self.client.get("/projetos/portico-de-elevacao")
        self.assertEqual(response.status_code, 200)
        self.assertContains(
            response,
            f'rel="canonical" href="{SITE_URL}/projetos/portico-de-elevacao"',
        )

    def test_unknown_route_returns_404_with_shell(self):
        response = self.client.get("/rota-inexistente")
        self.assertEqual(response.status_code, 404)
        self.assertContains(response, 'id="root"', status_code=404)
        self.assertContains(response, "Página não encontrada", status_code=404)
        self.assertContains(response, 'name="robots" content="noindex"', status_code=404)
