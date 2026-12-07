"""Validators for project uploads (RF-05).

Validation is by content, not by extension alone:
- images: Pillow verifies the file decodes; limits on size and dimensions;
  on save a WebP variant (max width 1600 px) replaces the original (RNF-03).
- GLB: extension ``.glb``, size limit ``MAX_GLB_UPLOAD_MB``, magic bytes
  ``glTF`` (binary glTF container).
"""

import os
import tempfile

from django.conf import settings
from django.core.exceptions import ValidationError
from PIL import Image

MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB
MAX_IMAGE_DIMENSION = 4000  # px (largest side)
IMAGE_EXTENSIONS = (".jpg", ".jpeg", ".png", ".webp")
WEBP_MAX_WIDTH = 1600  # px — variant generated on save

GLB_MAGIC = b"glTF"

FILE_TOO_LARGE_MESSAGE = "Arquivo maior que %(limit)s MB."
INVALID_IMAGE_MESSAGE = "Arquivo de imagem inválido ou corrompido."
UNSUPPORTED_IMAGE_MESSAGE = "Formato de imagem não suportado. Use .jpg, .jpeg, .png ou .webp."
IMAGE_TOO_LARGE_DIMENSIONS_MESSAGE = "Imagem com dimensões maiores que 4000×4000 px."
INVALID_GLB_MESSAGE = "Arquivo GLB inválido."


def validate_project_image(file) -> None:
    """Validate an uploaded project image: extension, size, real content
    (Pillow) and maximum dimensions."""
    name = file.name.lower()
    if not name.endswith(IMAGE_EXTENSIONS):
        raise ValidationError(UNSUPPORTED_IMAGE_MESSAGE)
    if file.size > MAX_IMAGE_UPLOAD_BYTES:
        raise ValidationError(
            FILE_TOO_LARGE_MESSAGE, params={"limit": MAX_IMAGE_UPLOAD_BYTES // (1024 * 1024)}
        )
    try:
        img = Image.open(file)
        img.verify()  # content check (decodes the file)
        width, height = img.size
    except Exception as exc:
        raise ValidationError(INVALID_IMAGE_MESSAGE) from exc
    finally:
        file.seek(0) if hasattr(file, "seek") else None
    if width > MAX_IMAGE_DIMENSION or height > MAX_IMAGE_DIMENSION:
        raise ValidationError(IMAGE_TOO_LARGE_DIMENSIONS_MESSAGE)


def validate_glb_file(file) -> None:
    """Validate an uploaded .glb model: extension, size limit and magic
    bytes ``glTF``."""
    max_mb = getattr(settings, "MAX_GLB_UPLOAD_MB", 30)
    if not file.name.lower().endswith(".glb"):
        raise ValidationError("Formato de modelo não suportado. Use .glb.")
    if file.size > max_mb * 1024 * 1024:
        raise ValidationError(
            FILE_TOO_LARGE_MESSAGE,
            params={"limit": max_mb},
        )
    if _read_magic(file) != GLB_MAGIC:
        raise ValidationError(INVALID_GLB_MESSAGE)


def _read_magic(file, size: int = 4) -> bytes:
    try:
        head = file.read(size)
    except Exception as exc:
        raise ValidationError(INVALID_GLB_MESSAGE) from exc
    finally:
        if hasattr(file, "seek"):
            file.seek(0)
    return head


def webp_variant(file) -> tuple[bytes, tuple[int, int]] | None:
    """Return ``(webp_bytes, (width, height))`` for the variant, or ``None``
    when the file is already a WebP no wider than the limit."""
    try:
        img = Image.open(file)
        img.load()
        width, height = img.size
    except Exception:
        return None
    if img.format == "WEBP" and width <= WEBP_MAX_WIDTH:
        return None

    fd, tmp_name = tempfile.mkstemp(suffix=".webp")
    os.close(fd)
    try:
        working = img
        if width > WEBP_MAX_WIDTH:
            new_height = round(height * WEBP_MAX_WIDTH / width)
            working = img.resize((WEBP_MAX_WIDTH, new_height), Image.LANCZOS)
            width, height = WEBP_MAX_WIDTH, new_height
        if working.mode in ("RGBA", "P", "LA"):
            working = working.convert("RGB")
        working.save(tmp_name, format="WEBP", quality=85, method=6)
        with open(tmp_name, "rb") as out:
            return out.read(), (width, height)
    finally:
        if os.path.exists(tmp_name):
            os.unlink(tmp_name)
