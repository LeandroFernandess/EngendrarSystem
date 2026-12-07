"""Sitemap, robots.txt, JSON-LD and hero preload (RNF-09, RF-02, RNF-03)."""

from django.conf import settings
from django.test import TestCase

SITE_URL = settings.SITE_URL


class SitemapTests(TestCase):
    # Without the Sites framework the sitemap uses the request host
    # (RequestSite); pin it to match SITE_URL.
    HOST = "localhost:8000"

    def test_sitemap_lists_the_six_public_routes(self):
        response = self.client.get("/sitemap.xml", HTTP_HOST=self.HOST)
        self.assertEqual(response.status_code, 200)
        content = response.content.decode()
        for route in (
            "/",
            "/projetos",
            "/central-tecnica",
            "/contato",
            "/seja-cliente",
            "/politica-de-privacidade",
        ):
            with self.subTest(route=route):
                self.assertIn(f"<loc>{SITE_URL}{route}</loc>", content)

    def test_sitemap_hides_private_areas(self):
        content = self.client.get("/sitemap.xml", HTTP_HOST=self.HOST).content.decode()
        self.assertNotIn(settings.ADMIN_URL, content)
        self.assertNotIn("/api/", content)


class RobotsTxtTests(TestCase):
    def test_blocks_admin_and_api_and_points_to_sitemap(self):
        response = self.client.get("/robots.txt")
        self.assertEqual(response.status_code, 200)
        content = response.content.decode()
        self.assertIn("User-agent: *", content)
        self.assertIn(f"Disallow: /{settings.ADMIN_URL}", content)
        self.assertIn("Disallow: /api/", content)
        self.assertIn(f"Sitemap: {SITE_URL}/sitemap.xml", content)


class JsonLdTests(TestCase):
    def test_home_embeds_localbusiness_json_ld(self):
        content = self.client.get("/").content.decode()
        self.assertIn('type="application/ld+json"', content)
        self.assertIn('"@type": "LocalBusiness"', content)
        self.assertIn('"legalName": "Engendrar Soluções Mecânicas Ltda"', content)
        self.assertIn('"taxID": "70.166.313/0001-08"', content)
        self.assertIn('"addressLocality": "Cataguases"', content)
        self.assertIn('"name": "Contagem"', content)
        self.assertIn('"email": "engendrarsolucoesmecanicas@gmail.com"', content)


class HeroPreloadTests(TestCase):
    def test_home_html_preloads_hero_variants_by_media(self):
        content = self.client.get("/").content.decode()
        self.assertIn('rel="preload" as="image" href="/static/hero-mobile.webp"', content)
        self.assertIn('media="(max-width: 640px)"', content)
        self.assertIn(
            'href="/static/hero-mobile.webp" media="(max-width: 640px)" fetchpriority="high"',
            content,
        )
        self.assertIn('href="/static/hero-desktop.webp" media="(min-width: 641px)"', content)

    def test_other_routes_do_not_preload_the_hero(self):
        content = self.client.get("/contato").content.decode()
        self.assertNotIn("hero-mobile.webp", content)
        self.assertNotIn("hero-desktop.webp", content)
