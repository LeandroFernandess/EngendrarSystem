"""Projects JSON API and the static catalog (RF-03, RF-04, section 7.5)."""

from pathlib import Path

from django.test import SimpleTestCase
from PIL import Image

from projects.catalog import CatalogImage, load_catalog

STATIC_ROOT = Path(__file__).resolve().parent.parent / "static" / "projects"


class CatalogTests(SimpleTestCase):
    """catalog.json and the files it points to."""

    def catalog_images(self) -> list[CatalogImage]:
        """Return every cover and gallery image of the catalog."""
        return [
            image for project in load_catalog() for image in (project["cover"], *project["images"])
        ]

    def test_slugs_are_unique(self):
        """No two projects share a slug."""
        slugs = [project["slug"] for project in load_catalog()]
        self.assertEqual(len(slugs), len(set(slugs)))

    def test_every_file_exists(self):
        """Every image and model of the catalog exists under static/projects/."""
        files = [image["file"] for image in self.catalog_images()]
        files += [project["model"] for project in load_catalog() if project["model"]]
        for file in files:
            self.assertTrue((STATIC_ROOT / file).is_file(), file)

    def test_image_dimensions_match_the_files(self):
        """The width and height in the catalog are the real image size."""
        for image in self.catalog_images():
            with Image.open(STATIC_ROOT / image["file"]) as opened:
                self.assertEqual(opened.size, (image["width"], image["height"]), image["file"])

    def test_models_are_binary_gltf(self):
        """Every .glb starts with the glTF magic bytes."""
        for project in load_catalog():
            if project["model"]:
                self.assertEqual((STATIC_ROOT / project["model"]).read_bytes()[:4], b"glTF")

    def test_every_image_has_alt_text(self):
        """Every image carries its alternative text."""
        for image in self.catalog_images():
            self.assertTrue(image["alt"].strip(), image["file"])


class ProjectsApiTests(SimpleTestCase):
    """GET /api/projects/ and /api/projects/{slug}/ (RF-03, RF-04)."""

    def test_list_returns_the_catalog_in_order(self):
        """The list follows the catalog order."""
        data = self.client.get("/api/projects/").json()
        self.assertEqual(
            [item["slug"] for item in data], [project["slug"] for project in load_catalog()]
        )

    def test_list_item_payload_and_cache_header(self):
        """List items carry the expected fields and cache header."""
        response = self.client.get("/api/projects/")
        self.assertEqual(response["Cache-Control"], "public, max-age=300")
        item = response.json()[0]
        first = load_catalog()[0]
        self.assertEqual(item["slug"], first["slug"])
        self.assertEqual(item["title"], first["title"])
        cover = item["cover"]
        self.assertEqual(cover["alt"], first["cover"]["alt"])
        self.assertTrue(cover["url"].startswith("/static/projects/"))
        self.assertEqual(cover["width"], first["cover"]["width"])
        self.assertEqual(cover["height"], first["cover"]["height"])
        self.assertTrue(item["model_url"].endswith(".glb"))

    def test_detail_returns_full_payload_with_images(self):
        """Detail returns full payload with images."""
        project = load_catalog()[0]
        data = self.client.get(f"/api/projects/{project['slug']}/").json()
        self.assertEqual(data["slug"], project["slug"])
        for key in ("technical", "solves", "description", "cover", "model_url", "images"):
            self.assertIn(key, data)
        self.assertEqual(len(data["images"]), len(project["images"]))
        self.assertEqual(data["images"][0]["alt"], project["images"][0]["alt"])

    def test_detail_404_for_unknown_slug(self):
        """An unknown slug answers 404."""
        response = self.client.get("/api/projects/slug-inexistente/")
        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json(), {"error": "Projeto não encontrado."})

    def test_detail_cache_header(self):
        """The detail carries the cache header."""
        slug = load_catalog()[0]["slug"]
        response = self.client.get(f"/api/projects/{slug}/")
        self.assertEqual(response["Cache-Control"], "public, max-age=300")

    def test_post_is_not_allowed(self):
        """POST returns 405."""
        self.assertEqual(self.client.post("/api/projects/").status_code, 405)
