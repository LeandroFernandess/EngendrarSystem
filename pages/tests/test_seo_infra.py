"""Sitemap, robots.txt, JSON-LD and hero preload."""

from django.conf import settings
from django.test import SimpleTestCase, override_settings

from pages.seo import json_ld
from projects.catalog import load_catalog

SITE_URL = settings.SITE_URL


class SitemapTests(SimpleTestCase):
    """sitemap.xml lists only the public routes."""

    HOST = "localhost:8000"

    def test_sitemap_lists_the_public_routes(self):
        """The sitemap lists the public routes."""
        response = self.client.get("/sitemap.xml", HTTP_HOST=self.HOST)
        self.assertEqual(response.status_code, 200)
        content = response.content.decode()
        for route in (
            "/",
            "/projetos",
            "/seja-cliente",
            "/politica-de-privacidade",
        ):
            with self.subTest(route=route):
                self.assertIn(f"<loc>{SITE_URL}{route}</loc>", content)

    def test_sitemap_hides_the_api(self):
        """API paths are not in the sitemap."""
        content = self.client.get("/sitemap.xml", HTTP_HOST=self.HOST).content.decode()
        self.assertNotIn("/api/", content)

    def test_sitemap_lists_every_published_project(self):
        """Each catalog project has its own sitemap entry."""
        content = self.client.get("/sitemap.xml", HTTP_HOST=self.HOST).content.decode()
        for project in load_catalog():
            with self.subTest(slug=project["slug"]):
                self.assertIn(f"{SITE_URL}/projetos/{project['slug']}</loc>", content)

    def test_home_has_an_absolute_open_graph_image(self):
        """The shell emits og:image and og:image:alt with an absolute URL."""
        content = self.client.get("/", HTTP_HOST=self.HOST).content.decode()
        self.assertIn('<meta property="og:image" content="', content)
        self.assertIn(f'content="{SITE_URL}/static/', content)
        self.assertIn('<meta property="og:image:alt"', content)


class RobotsTxtTests(SimpleTestCase):
    """robots.txt."""

    def test_blocks_api_and_points_to_sitemap(self):
        """Blocks the API and points to the sitemap."""
        response = self.client.get("/robots.txt")
        self.assertEqual(response.status_code, 200)
        content = response.content.decode()
        self.assertIn("User-agent: *", content)
        self.assertIn("Disallow: /api/", content)
        self.assertIn(f"Sitemap: {SITE_URL}/sitemap.xml", content)


class JsonLdTests(SimpleTestCase):
    """LocalBusiness JSON-LD in the shell."""

    def test_home_embeds_localbusiness_json_ld(self):
        """The home page embeds the LocalBusiness JSON-LD."""
        content = self.client.get("/").content.decode()
        self.assertIn('type="application/ld+json"', content)
        self.assertIn('"@type": "LocalBusiness"', content)
        self.assertIn('"legalName": "Engendrar Soluções Mecânicas Ltda"', content)
        self.assertIn('"taxID": "70.166.313/0001-08"', content)
        self.assertIn('"addressLocality": "Cataguases"', content)
        self.assertIn('"name": "Contagem"', content)
        self.assertIn('"email": "contato.engendrar@gmail.com"', content)

    @override_settings(SITE_URL="https://example.com/</script><script>alert(1)</script>")
    def test_json_ld_escapes_html_metacharacters(self):
        """SITE_URL cannot close the JSON-LD script element."""
        rendered = json_ld()
        self.assertNotIn("</script>", rendered)
        self.assertIn("\\u003c/script\\u003e", rendered)


class ContactRouteTests(SimpleTestCase):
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
