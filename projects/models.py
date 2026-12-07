"""Projects of the portfolio: gallery images and 3D models (RF-05)."""

import uuid
from pathlib import Path

from django.core.files.base import ContentFile, File
from django.db import models
from django.db.models.functions import Lower

from base.models import TimeStampedModel

from .validators import (
    MAX_IMAGE_UPLOAD_BYTES,
    validate_glb_file,
    validate_project_image,
    webp_variant,
)


def project_media_path(instance, filename) -> str:
    """Store media under ``media/projects/{project id}/`` with a uuid4 name
    (RF-05: stable, cacheable URLs).

    New objects do not have a pk yet, so the file lands in ``projects/tmp/``
    and is moved by ``save()`` after the INSERT.
    """
    pk = getattr(instance, "project_id", None) or getattr(instance, "pk", None)
    suffix = Path(filename).suffix.lower() or ".bin"
    if pk is None:
        return f"projects/tmp/{uuid.uuid4().hex}{suffix}"
    return f"projects/{pk}/{uuid.uuid4().hex}{suffix}"


def image_dimensions(image_field) -> tuple[int | None, int | None]:
    """Width/height of a stored image, without failing on missing files."""
    from PIL import Image

    try:
        with image_field.storage.open(image_field.name, "rb") as fh:
            with Image.open(fh) as img:
                return img.size
    except Exception:
        return (None, None)


def _replace_with_webp(file_field) -> bool:
    """Convert a stored image to the WebP variant (<= 1600 px wide) in place;
    delete the original file. Returns True when the field was replaced."""
    if not file_field or not file_field.name:
        return False
    if file_field.size > MAX_IMAGE_UPLOAD_BYTES:
        return False
    with file_field.storage.open(file_field.name, "rb") as fh:
        result = webp_variant(fh)
    if result is None:
        return False
    content, _ = result
    directory = str(Path(file_field.name).parent)
    saved = file_field.storage.save(f"{directory}/{uuid.uuid4().hex}.webp", ContentFile(content))
    file_field.storage.delete(file_field.name)
    file_field.name = saved
    return True


def _relocate_tmp_file(file_field) -> bool:
    """Move a file uploaded before the INSERT from projects/tmp/ to
    projects/{pk}/ (RF-05: media path uses the project id)."""
    if not file_field or not file_field.name:
        return False
    if not file_field.name.startswith("projects/tmp/"):
        return False
    suffix = Path(file_field.name).suffix
    new_name = f"projects/{file_field.instance.pk}/{uuid.uuid4().hex}{suffix}"
    saved = file_field.storage.save(new_name, File(file_field.open("rb")))
    file_field.storage.delete(file_field.name)
    file_field.name = saved
    return True


class Project(TimeStampedModel):
    title = models.CharField("título", max_length=120)
    slug = models.SlugField("slug", max_length=140, unique=True)
    summary = models.CharField("resumo", max_length=200)
    technical = models.TextField("solução técnica")
    solves = models.TextField("o que resolve")
    description = models.TextField("descrição completa", max_length=3000)
    cover_image = models.ImageField(
        "imagem de capa", upload_to=project_media_path, validators=[validate_project_image]
    )
    cover_alt = models.CharField("texto alternativo da capa", max_length=160)
    model_file = models.FileField(
        "modelo 3D (.glb)",
        upload_to=project_media_path,
        blank=True,
        validators=[validate_glb_file],
    )
    is_published = models.BooleanField("publicado", default=False)
    display_order = models.PositiveIntegerField("ordem de exibição", default=0)

    class Meta:
        ordering = ("display_order", Lower("title").asc())
        indexes = [models.Index(fields=["is_published", "display_order"])]
        verbose_name = "projeto"
        verbose_name_plural = "projetos"

    def __str__(self) -> str:
        return self.title

    def save(self, *args, **kwargs):
        is_new = self._state.adding
        super().save(*args, **kwargs)

        changed = False
        if is_new:
            changed |= _relocate_tmp_file(self.cover_image)
            changed |= _relocate_tmp_file(self.model_file)
        if _replace_with_webp(self.cover_image):
            changed = True
        if changed:
            super().save(update_fields=["cover_image", "model_file"])

    @property
    def model_url(self) -> str | None:
        return self.model_file.url if self.model_file else None


class ProjectImage(TimeStampedModel):
    project = models.ForeignKey(
        Project,
        on_delete=models.CASCADE,
        related_name="images",
        verbose_name="projeto",
    )
    image = models.ImageField(
        "imagem", upload_to=project_media_path, validators=[validate_project_image]
    )
    alt_text = models.CharField("texto alternativo", max_length=160)
    display_order = models.PositiveIntegerField("ordem de exibição", default=0)

    class Meta:
        ordering = ("project", "display_order")
        indexes = [models.Index(fields=["project", "display_order"])]
        verbose_name = "imagem do projeto"
        verbose_name_plural = "imagens do projeto"

    def __str__(self) -> str:
        return f"{self.project.title} — {self.alt_text}"

    def save(self, *args, **kwargs):
        is_new = self._state.adding
        super().save(*args, **kwargs)

        changed = False
        if is_new and _relocate_tmp_file(self.image):
            changed = True
        if _replace_with_webp(self.image):
            changed = True
        if changed:
            super().save(update_fields=["image"])
