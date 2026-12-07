"""Admin access control (RF-05, RF-12, RNF-06) and SPA slug routes (RF-04)."""

import io
import shutil
import tempfile

from django.contrib.auth.models import Group, User
from django.core.files.base import ContentFile
from django.test import TestCase, override_settings
from django.urls import reverse
from PIL import Image

from projects.models import Project, ProjectImage

ADMIN_URL = None  # resolved in setUp from settings (non-default path)


def jpeg_bytes(size=(200, 150)) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", size, color=(200, 180, 140)).save(buffer, format="JPEG")
    return buffer.getvalue()


_media_dir = tempfile.mkdtemp(prefix="engendrar-perm-tests-")


@override_settings(MEDIA_ROOT=_media_dir)
class AdminPermissionTests(TestCase):
    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(_media_dir, ignore_errors=True)
        super().tearDownClass()

    @classmethod
    def setUpTestData(cls):
        # is_staff=True: the admin site requires staff status before any
        # object-level permission check (the 403 branch under test).
        cls.conteudo = User.objects.create_user(
            username="conteudo",
            password="SenhaForte!12345",
            email="c@x.com",
            is_staff=True,
        )
        cls.comercial = User.objects.create_user(
            username="comercial",
            password="SenhaForte!12345",
            email="co@x.com",
            is_staff=True,
        )
        cls.conteudo.groups.set(Group.objects.filter(name="Conteúdo"))
        cls.comercial.groups.set(Group.objects.filter(name="Comercial"))

        cls.project = Project.objects.create(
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
        cls.project.cover_image.save("cover.jpg", ContentFile(jpeg_bytes()), save=True)

    def _change_url(self) -> str:
        return reverse("admin:projects_project_change", args=[self.project.pk])

    def _list_url(self) -> str:
        return reverse("admin:projects_project_changelist")

    def test_anonymous_user_is_redirected_to_login(self):
        response = self.client.get(self._list_url())
        self.assertEqual(response.status_code, 302)
        self.assertIn("login", response.url)

    def test_conteudo_group_can_manage_projects(self):
        self.client.force_login(self.conteudo)
        self.assertEqual(self.client.get(self._list_url()).status_code, 200)
        self.assertEqual(self.client.get(self._change_url()).status_code, 200)

    def test_comercial_group_is_denied_project_pages(self):
        self.client.force_login(self.comercial)
        self.assertEqual(self.client.get(self._list_url()).status_code, 403)
        self.assertEqual(self.client.get(self._change_url()).status_code, 403)

    def test_superuser_can_manage_projects(self):
        admin = User.objects.create_superuser(
            username="admin", password="SenhaForte!12345", email="a@x.com"
        )
        self.client.force_login(admin)
        self.assertEqual(self.client.get(self._list_url()).status_code, 200)


@override_settings(MEDIA_ROOT=_media_dir)
class SpaSlugRouteTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        published = Project.objects.create(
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
        published.cover_image.save("cover.jpg", ContentFile(jpeg_bytes()), save=True)
        ProjectImage.objects.create(
            project=published, alt_text="Pórtico — imagem 2", display_order=1
        ).image.save("g.jpg", ContentFile(jpeg_bytes()), save=True)
        Project.objects.create(
            title="Projeto oculto",
            slug="projeto-oculto",
            summary="Resumo.",
            technical="Técnico.",
            solves="Resolve.",
            description="Descrição.",
            cover_alt="Oculto — imagem 1",
            display_order=2,
        )

    def test_published_slug_serves_shell_with_project_metadata_route(self):
        response = self.client.get("/projetos/portico-de-elevacao")
        self.assertEqual(response.status_code, 200)
        self.assertIn(
            'rel="canonical" href="http://localhost:8000/projetos/portico-de-elevacao"',
            response.content.decode(),
        )

    def test_unpublished_slug_returns_404_with_shell(self):
        response = self.client.get("/projetos/projeto-oculto")
        self.assertEqual(response.status_code, 404)
        self.assertContains(response, 'id="root"', status_code=404)

    def test_unknown_slug_returns_404_with_shell(self):
        response = self.client.get("/projetos/slug-inexistente")
        self.assertEqual(response.status_code, 404)
        self.assertContains(response, "Página não encontrada", status_code=404)
