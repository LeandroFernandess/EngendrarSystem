"""Import portfolio projects from the static site (RF-06).

Usage:
    python manage.py import_portfolio_projects --source <portfolio path>

- Source must contain ``assets/data/projects.json`` (else exit code != 0).
- First image of each project becomes the cover; every image becomes a
  gallery item; projects are ordered by the JSON ``id``.
- ``alt_text`` is generated as "{title} — image {n}" and is marked for
  review in the Admin.
- Idempotent: re-running does not duplicate projects (key: slug); images
  already imported (same display_order) are not duplicated.
- ``--dry-run`` lists what would happen without writing anything.
- Imported projects stay with ``is_published=False`` until reviewed.
"""

import json
from pathlib import Path

from django.core.files import File
from django.core.management.base import BaseCommand, CommandError
from django.utils.text import slugify

from projects.models import Project, ProjectImage

PROJECTS_RELPATH = Path("assets") / "data" / "projects.json"


class Command(BaseCommand):
    help = "Import the portfolio projects (RF-06) from a static portfolio folder."

    def add_arguments(self, parser):
        parser.add_argument(
            "--source",
            required=True,
            help="Path to the portfolio project (contains assets/data/projects.json).",
        )
        parser.add_argument("--dry-run", action="store_true", help="Do not write anything.")

    def handle(self, *args, **options):
        source = Path(options["source"]).resolve()
        projects_file = source / PROJECTS_RELPATH
        if not projects_file.exists():
            raise CommandError(f"projects.json não encontrado em: {projects_file}")

        try:
            data = json.loads(projects_file.read_text())
        except json.JSONDecodeError as exc:
            raise CommandError(f"projects.json inválido: {exc}") from exc

        dry_run = options["dry_run"]
        if dry_run:
            self.stdout.write(self.style.WARNING("Modo --dry-run: nada será gravado."))

        created_count = 0
        updated_count = 0
        for item in data:
            slug = slugify(item["title"], allow_unicode=False)
            if dry_run:
                image_count = len(item.get("images", []))
                self.stdout.write(
                    f"[dry-run] projeto: {item['title']} (slug {slug}, "
                    f"{image_count} imagens, modelo: {item.get('model', '—')})"
                )
                continue

            update_values = {
                "title": item["title"],
                "summary": item["summary"],
                "technical": item["technical"],
                "solves": item["solves"],
                "description": item["description"],
                "display_order": item["id"],
            }
            # On creation only: projects start unpublished until reviewed
            # (RF-06); re-imports never revert Admin publication or alts.
            # create_defaults REPLACES `defaults` on creation in this Django
            # version, so the full field set is merged here.
            create_values = {
                **update_values,
                "is_published": False,
                "cover_alt": f"{item['title']} — imagem 1",
            }
            project, created = Project.objects.update_or_create(
                slug=slug,
                defaults=update_values,
                create_defaults=create_values,
            )
            created_count += created
            updated_count += not created
            self._import_model(project, item, source)
            self._import_images(project, item, source)
            self._ensure_cover(project)
            self.stdout.write(
                f"{'criado' if created else 'atualizado'}: {project.title} "
                f"({len(item.get('images', []))} imagens)"
            )

        if dry_run:
            self.stdout.write(f"[dry-run] {len(data)} projetos seriam processados.")
        else:
            self.stdout.write(
                self.style.SUCCESS(
                    f"Concluído: {created_count} criados, {updated_count} atualizados."
                )
            )

    def _import_model(self, project: Project, item: dict, source: Path) -> None:
        """Replace (or create) the .glb model file on every run."""
        model_rel = item.get("model")
        if not model_rel:
            return
        model_path = source / model_rel
        if not model_path.exists():
            self.stderr.write(self.style.WARNING(f"aviso: modelo ausente: {model_path}"))
            return
        old_name = project.model_file.name
        with model_path.open("rb") as fh:
            project.model_file.save(model_path.name, File(fh), save=False)
        project.save(update_fields=["model_file"])
        if old_name and old_name != project.model_file.name:
            project.model_file.storage.delete(old_name)

    def _import_images(self, project: Project, item: dict, source: Path) -> None:
        existing = set(project.images.values_list("display_order", flat=True))
        for order, image_rel in enumerate(item.get("images", []), start=1):
            image_path = source / image_rel
            if not image_path.exists():
                self.stderr.write(self.style.WARNING(f"aviso: imagem ausente: {image_path}"))
                continue
            if order in existing:
                continue  # idempotent: already imported
            # Generated alt text — flagged for human review in the Admin (RF-06).
            image = ProjectImage(
                project=project,
                alt_text=f"{project.title} — imagem {order}",
                display_order=order,
            )
            with image_path.open("rb") as fh:
                image.image.save(Path(image_path).name, File(fh), save=False)
            image.save()

    def _ensure_cover(self, project: Project) -> None:
        """First gallery image becomes the cover, stored as its own file."""
        first = project.images.filter(display_order=1).first()
        if not first:
            self.stderr.write(self.style.WARNING(f"aviso: projeto sem imagens: {project.title}"))
            return
        if not project.cover_image or not project.cover_image.name:
            with first.image.open("rb") as fh:
                project.cover_image.save(f"cover-{project.slug}.webp", File(fh), save=True)
        if not project.cover_alt:
            project.cover_alt = f"{project.title} — imagem 1"
            project.save(update_fields=["cover_alt"])
