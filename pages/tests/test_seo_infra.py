"""Sitemap, robots.txt, JSON-LD and hero preload (RNF-09, RF-02, RNF-03)."""

from django.conf import settings
from django.test import TestCase

SITE_URL = settings.SITE_URL


class SitemapTests(TestCase):
    """sitemap.xml lists only the public routes (RNF-09)."""

    HOST = "localhost:8000"

    def test_sitemap_lists_the_six_public_routes(self):
        """The sitemap lists the public routes."""
        response = self.client.get("/sitemap.xml", HTTP_HOST=self.HOST)
        self.assertEqual(response.status_code, 200)
        content = response.content.decode()
        for route in (
            "/",
            "/projetos",
            "/central-tecnica",
            "/seja-cliente",
            "/politica-de-privacidade",
        ):
            with self.subTest(route=route):
                self.assertIn(f"<loc>{SITE_URL}{route}</loc>", content)

    def test_sitemap_hides_private_areas(self):
        """Admin and API paths are not in the sitemap."""
        content = self.client.get("/sitemap.xml", HTTP_HOST=self.HOST).content.decode()
        self.assertNotIn(settings.ADMIN_URL, content)
        self.assertNotIn("/api/", content)


class RobotsTxtTests(TestCase):
    """robots.txt (RNF-09)."""

    def test_blocks_admin_and_api_and_points_to_sitemap(self):
        """Blocks the admin and the API and points to the sitemap."""
        response = self.client.get("/robots.txt")
        self.assertEqual(response.status_code, 200)
        content = response.content.decode()
        self.assertIn("User-agent: *", content)
        self.assertIn(f"Disallow: /{settings.ADMIN_URL}", content)
        self.assertIn("Disallow: /api/", content)
        self.assertIn(f"Sitemap: {SITE_URL}/sitemap.xml", content)


class JsonLdTests(TestCase):
    """LocalBusiness JSON-LD in the shell (RNF-09)."""

    def test_home_embeds_localbusiness_json_ld(self):
        """The home page embeds the LocalBusiness JSON-LD."""
        content = self.client.get("/").content.decode()
        self.assertIn('type="application/ld+json"', content)
        self.assertIn('"@type": "LocalBusiness"', content)
        self.assertIn('"legalName": "Engendrar Soluções Mecânicas Ltda"', content)
        self.assertIn('"taxID": "70.166.313/0001-08"', content)
        self.assertIn('"addressLocality": "Cataguases"', content)
        self.assertIn('"name": "Contagem"', content)
        self.assertIn('"email": "engendrarsolucoesmecanicas@gmail.com"', content)


class HeroPreloadTests(TestCase):
    """The home page preloads no hero image (2026-12-08)."""

    def test_home_does_not_preload_a_hero_image(self):
        """Home does not preload a hero image."""
        content = self.client.get("/").content.decode()
        self.assertNotIn("hero-mobile.webp", content)
        self.assertNotIn("hero-desktop.webp", content)


class ContactRouteTests(TestCase):
    """/contato left the site (2026-12-08)."""

    def test_contato_redirects_permanently_to_seja_cliente(self):
        """/contato answers 301 to /seja-cliente."""
        response = self.client.get("/contato")
        self.assertEqual(response.status_code, 301)
        self.assertEqual(response["Location"], "/seja-cliente")

    def test_sitemap_no_longer_lists_contato(self):
        """The sitemap no longer lists /contato."""
        content = self.client.get("/sitemap.xml").content.decode()
        self.assertNotIn("/contato<", content)
