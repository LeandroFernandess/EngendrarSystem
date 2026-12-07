"""import_portfolio_projects command (RF-06) with synthetic fixtures."""

import io
import shutil
import tempfile

from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase, override_settings
from PIL import Image

from projects.models import Project, ProjectImage
from projects.tests.helpers import make_portfolio

PORTFOLIO_DATA = [
    {
        "id": 1,
        "title": "Garfo Paleteiro",
        "summary": "Implemento para cargas paletizadas.",
        "technical": "Estrutura para acoplamento a sistemas de elevação.",
        "solves": "Reduz transporte manual e riscos.",
        "description": "Descrição completa do garfo paleteiro.",
        "model": "assets/imgs/glb/GARFO.glb",
        "images": ["assets/imgs/projects/Garfo1.jpeg", "assets/imgs/projects/Garfo2.jpeg"],
    },
    {
        "id": 2,
        "title": "Mesa Modular de Soldagem",
        "summary": "Mesa para fabricação.",
        "technical": "Sistema modular de fixação.",
        "solves": "Reduz tempo de preparação.",
        "description": "Descrição completa da mesa modular.",
        "model": "assets/imgs/glb/MESA.glb",
        "images": ["assets/imgs/projects/Mesa1.jpeg"],
    },
]


def jpeg_bytes(size=(200, 150)) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", size, color=(200, 180, 140)).save(buffer, format="JPEG")
    return buffer.getvalue()


_media_dir = tempfile.mkdtemp(prefix="engendrar-import-tests-")


@override_settings(MEDIA_ROOT=_media_dir)
class ImportCommandTests(TestCase):
    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(_media_dir, ignore_errors=True)
        super().tearDownClass()

    def setUp(self):
        self.source = make_portfolio(tempfile.mkdtemp(prefix="engendrar-src-"), PORTFOLIO_DATA)
        self.addCleanup(shutil.rmtree, self.source, ignore_errors=True)

    def run_import(self, *args):
        return call_command("import_portfolio_projects", "--source", str(self.source), *args)

    def test_imports_projects_images_and_models(self):
        self.run_import()
        self.assertEqual(Project.objects.count(), 2)
        self.assertEqual(ProjectImage.objects.count(), 3)
        garfo = Project.objects.get(slug="garfo-paleteiro")
        self.assertEqual(garfo.display_order, 1)
        self.assertFalse(garfo.is_published)
        self.assertTrue(garfo.cover_image.name.endswith(".webp"))
        self.assertIn(f"projects/{garfo.pk}/", garfo.cover_image.name)
        self.assertTrue(garfo.model_file.name.endswith(".glb"))
        self.assertEqual(garfo.images.count(), 2)
        first = garfo.images.get(display_order=1)
        self.assertEqual(first.alt_text, "Garfo Paleteiro — imagem 1")

    def test_is_idempotent_by_slug(self):
        self.run_import()
        before = Project.objects.count()
        self.run_import()
        self.assertEqual(Project.objects.count(), before)
        self.assertEqual(ProjectImage.objects.count(), 3)
        self.assertEqual(Project.objects.filter(slug="garfo-paleteiro").count(), 1)

    def test_imported_projects_stay_unpublished(self):
        self.run_import()
        self.assertEqual(Project.objects.filter(is_published=True).count(), 0)

    def test_reimport_keeps_admin_publication_and_alts(self):
        self.run_import()
        Project.objects.update(is_published=True)
        self.run_import()
        self.assertEqual(Project.objects.filter(is_published=True).count(), 2)
        # cover_alt filled on creation survives re-imports.
        self.assertEqual(
            Project.objects.get(slug="garfo-paleteiro").cover_alt,
            "Garfo Paleteiro — imagem 1",
        )

    def test_dry_run_writes_nothing(self):
        self.run_import("--dry-run")
        self.assertEqual(Project.objects.count(), 0)
        self.assertEqual(ProjectImage.objects.count(), 0)

    def test_missing_source_fails_with_clear_message(self):
        with self.assertRaises(CommandError) as ctx:
            call_command(
                "import_portfolio_projects",
                "--source",
                tempfile.mkdtemp(prefix="empty-source-"),
            )
        self.assertIn("projects.json não encontrado", str(ctx.exception))

    def test_invalid_json_fails(self):
        from pathlib import Path

        source = tempfile.mkdtemp(prefix="engendrar-badjson-")
        self.addCleanup(shutil.rmtree, source, ignore_errors=True)
        root = Path(source)
        (root / "assets" / "data").mkdir(parents=True)
        (root / "assets" / "data" / "projects.json").write_text("{invalid")
        with self.assertRaises(CommandError) as ctx:
            call_command("import_portfolio_projects", "--source", source)
        self.assertIn("inválido", str(ctx.exception))
