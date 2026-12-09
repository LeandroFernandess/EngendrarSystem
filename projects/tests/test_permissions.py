"""Admin access control (RF-05, RF-12, RNF-06) and SPA slug routes (RF-04)."""

import shutil
import tempfile

from django.contrib.auth.models import Group, User
from django.core.files.base import ContentFile
from django.test import TestCase, override_settings
from django.urls import reverse

from projects.models import Project, ProjectImage
from projects.tests.helpers import image_bytes

_media_dir = tempfile.mkdtemp(prefix="engendrar-perm-tests-")


@override_settings(MEDIA_ROOT=_media_dir)
class AdminPermissionTests(TestCase):
    """Project admin access by group (RF-05, RF-12, RNF-06)."""

    @classmethod
    def tearDownClass(cls):
        """Remove the temporary MEDIA_ROOT."""
        shutil.rmtree(_media_dir, ignore_errors=True)
        super().tearDownClass()

    @classmethod
    def setUpTestData(cls):
        # is_staff=True: the admin site requires staff status before any
        # object-level permission check (the 403 branch under test).
        """Create users of each group, a superuser and one project."""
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
        cls.project.cover_image.save("cover.jpg", ContentFile(image_bytes()), save=True)

    def _change_url(self) -> str:
        """Return the Admin change URL of the test project."""
        return reverse("admin:projects_project_change", args=[self.project.pk])

    def _list_url(self) -> str:
        """Return the Admin list URL of the projects."""
        return reverse("admin:projects_project_changelist")

    def test_anonymous_user_is_redirected_to_login(self):
        """Anonymous user is redirected to login."""
        response = self.client.get(self._list_url())
        self.assertEqual(response.status_code, 302)
        self.assertIn("login", response["Location"])

    def test_conteudo_group_can_manage_projects(self):
        """The Conteúdo group can manage projects."""
        self.client.force_login(self.conteudo)
        self.assertEqual(self.client.get(self._list_url()).status_code, 200)
        self.assertEqual(self.client.get(self._change_url()).status_code, 200)

    def test_comercial_group_is_denied_project_pages(self):
        """The Comercial group gets 403 on project pages."""
        self.client.force_login(self.comercial)
        self.assertEqual(self.client.get(self._list_url()).status_code, 403)
        self.assertEqual(self.client.get(self._change_url()).status_code, 403)

    def test_superuser_can_manage_projects(self):
        """Superuser can manage projects."""
        admin = User.objects.create_superuser(
            username="admin", password="SenhaForte!12345", email="a@x.com"
        )
        self.client.force_login(admin)
        self.assertEqual(self.client.get(self._list_url()).status_code, 200)


@override_settings(MEDIA_ROOT=_media_dir)
class SpaSlugRouteTests(TestCase):
    """/projetos/{slug} shell routes (RF-04)."""

    @classmethod
    def setUpTestData(cls):
        """Create one published and one unpublished project."""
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
        published.cover_image.save("cover.jpg", ContentFile(image_bytes()), save=True)
        ProjectImage.objects.create(
            project=published, alt_text="Pórtico — imagem 2", display_order=1
        ).image.save("g.jpg", ContentFile(image_bytes()), save=True)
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
        """A published slug serves the shell with the project metadata."""
        response = self.client.get("/projetos/portico-de-elevacao")
        self.assertEqual(response.status_code, 200)
        self.assertIn(
            'rel="canonical" href="http://localhost:8000/projetos/portico-de-elevacao"',
            response.content.decode(),
        )

    def test_unpublished_slug_returns_404_with_shell(self):
        """Unpublished slug returns 404 with shell."""
        response = self.client.get("/projetos/projeto-oculto")
        self.assertEqual(response.status_code, 404)
        self.assertContains(response, 'id="root"', status_code=404)

    def test_unknown_slug_returns_404_with_shell(self):
        """Unknown slug returns 404 with shell."""
        response = self.client.get("/projetos/slug-inexistente")
        self.assertEqual(response.status_code, 404)
        self.assertContains(response, "Página não encontrada", status_code=404)
