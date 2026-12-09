"""Projects JSON API behaviour (RF-03, RF-04, section 7.5)."""

import shutil
import tempfile
from pathlib import Path

from django.core.files.base import ContentFile
from django.test import TestCase, override_settings

from projects.models import Project, ProjectImage
from projects.tests.helpers import image_bytes

_media_dir = tempfile.mkdtemp(prefix="engendrar-api-tests-")


@override_settings(MEDIA_ROOT=_media_dir)
class ProjectsApiTests(TestCase):
    """Projects API (RF-03, RF-04)."""

    @classmethod
    def tearDownClass(cls):
        """Remove the temporary MEDIA_ROOT."""
        shutil.rmtree(_media_dir, ignore_errors=True)
        super().tearDownClass()

    @classmethod
    def setUpTestData(cls):
        """Create published and unpublished projects with images."""
        cls.published = Project.objects.create(
            title="Pórtico de Elevação",
            slug="portico-de-elevacao",
            summary="Estrutura para elevação segura de cargas.",
            technical="Estrutura dimensionada para içamento.",
            solves="Reduz esforço operacional e riscos.",
            description="Projeto completo do pórtico de elevação.",
            cover_alt="Pórtico de Elevação — imagem 1",
            display_order=1,
            is_published=True,
        )
        cls.published.cover_image.save("cover.jpg", ContentFile(image_bytes()), save=True)
        cls.unpublished = Project.objects.create(
            title="Projeto oculto",
            slug="projeto-oculto",
            summary="Resumo.",
            technical="Técnico.",
            solves="Resolve.",
            description="Descrição.",
            cover_alt="Projeto oculto — imagem 1",
            display_order=2,
            is_published=False,
        )
        cls.unpublished.cover_image.save("cover2.jpg", ContentFile(image_bytes()), save=True)
        cls.image = ProjectImage.objects.create(
            project=cls.published,
            alt_text="Pórtico de Elevação — imagem 2",
            display_order=1,
        )
        cls.image.image.save("gallery.jpg", ContentFile(image_bytes()), save=True)
        cls.glb = ContentFile(b"glTF" + b"\x00" * 512, name="portico.glb")
        cls.published.model_file.save("portico.glb", cls.glb, save=True)

    def test_list_returns_only_published_projects_in_order(self):
        """List returns only published projects in order."""
        second = Project.objects.create(
            title="Mesa Modular de Soldagem",
            slug="mesa-modular-de-soldagem",
            summary="Mesa modular.",
            technical="Sistema modular de fixação.",
            solves="Reduz tempo de preparação.",
            description="Mesa modular de soldagem.",
            cover_alt="Mesa Modular — imagem 1",
            display_order=0,
            is_published=True,
        )
        second.cover_image.save("cover3.jpg", ContentFile(image_bytes()), save=True)
        data = self.client.get("/api/projects/").json()
        self.assertEqual(
            [item["slug"] for item in data], ["mesa-modular-de-soldagem", "portico-de-elevacao"]
        )
        self.assertNotIn("projeto-oculto", [item["slug"] for item in data])

    def test_list_item_payload_and_cache_header(self):
        """List items carry the expected fields and cache header."""
        response = self.client.get("/api/projects/")
        self.assertEqual(response["Cache-Control"], "public, max-age=300")
        item = response.json()[0]
        self.assertEqual(item["slug"], "portico-de-elevacao")
        self.assertEqual(item["title"], "Pórtico de Elevação")
        self.assertIn("cover", item)
        cover = item["cover"]
        self.assertEqual(cover["alt"], "Pórtico de Elevação — imagem 1")
        self.assertTrue(cover["url"].startswith("/media/projects/"))
        self.assertEqual(cover["width"], 200)
        self.assertEqual(cover["height"], 150)
        self.assertTrue(item["model_url"].endswith(".glb"))

    def test_detail_returns_full_payload_with_images(self):
        """Detail returns full payload with images."""
        data = self.client.get("/api/projects/portico-de-elevacao/").json()
        self.assertEqual(data["slug"], "portico-de-elevacao")
        for key in ("technical", "solves", "description", "cover", "model_url", "images"):
            self.assertIn(key, data)
        self.assertEqual(len(data["images"]), 1)
        self.assertEqual(data["images"][0]["alt"], "Pórtico de Elevação — imagem 2")

    def test_detail_404_for_unknown_slug(self):
        """An unknown slug answers 404."""
        response = self.client.get("/api/projects/slug-inexistente/")
        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json(), {"error": "Projeto não encontrado."})

    def test_detail_404_for_unpublished_project(self):
        """An unpublished project answers 404."""
        response = self.client.get("/api/projects/projeto-oculto/")
        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json()["error"], "Projeto não encontrado.")

    def test_detail_cache_header(self):
        """The detail carries the cache header."""
        response = self.client.get("/api/projects/portico-de-elevacao/")
        self.assertEqual(response["Cache-Control"], "public, max-age=300")

    def test_detail_converts_upload_to_webp_variant(self):
        """Uploaded images are served as their WebP variant."""
        stored = Project.objects.get(slug="portico-de-elevacao").cover_image
        self.assertTrue((stored.name or "").endswith(".webp"))
        self.assertTrue(stored.size < 5 * 1024 * 1024)

    def test_media_files_are_stored_under_projects_pk_with_uuid_names(self):
        """Media files live under projects/{pk}/ with uuid names."""
        cover = Project.objects.get(slug="portico-de-elevacao").cover_image
        path = Path(cover.name or "")
        self.assertEqual(path.parent.name, str(self.published.pk))
        stem = path.stem
        self.assertEqual(len(stem), 32)  # uuid4 hex
