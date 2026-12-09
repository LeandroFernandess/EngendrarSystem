"""Validators for project uploads (RF-05)."""

import io
import tempfile
from pathlib import Path
from unittest import mock

import django.core.files.base
from django.core.exceptions import ValidationError
from django.test import SimpleTestCase, override_settings
from PIL import Image

from projects import validators
from projects.tests.helpers import image_bytes


def make_image_file(
    name: str, fmt: str = "JPEG", size: tuple[int, int] = (200, 150)
) -> django.core.files.base.ContentFile[bytes]:
    """Wrap an image of the given size and format in an uploaded file."""
    return django.core.files.base.ContentFile(image_bytes(fmt, size), name=name)


class ImageValidatorTests(SimpleTestCase):
    """validate_project_image (RF-05)."""

    def test_accepts_supported_images(self):
        """JPEG, PNG and WebP images are accepted."""
        for name in ("foto.jpg", "foto.jpeg", "foto.png", "foto.webp"):
            with self.subTest(name=name):
                fmt = (
                    "PNG" if name.endswith(".png") else "WEBP" if name.endswith(".webp") else "JPEG"
                )
                validators.validate_project_image(make_image_file(name, fmt=fmt))

    def test_rejects_unsupported_extension(self):
        """Rejects unsupported extension."""
        with self.assertRaises(ValidationError):
            validators.validate_project_image(make_image_file("foto.gif", fmt="GIF"))

    def test_rejects_fake_image_content(self):
        """A file with an image extension but other content is rejected."""
        file = mock.Mock()
        file.name = "fake.jpg"
        file.size = 100
        file.read.return_value = b"this is not an image at all"
        file.seek.return_value = None
        with self.assertRaises(ValidationError):
            validators.validate_project_image(file)

    @override_settings()
    def test_rejects_oversized_file(self):
        """Rejects oversized file."""
        file = make_image_file("grande.jpg")
        file.size = validators.MAX_IMAGE_UPLOAD_BYTES + 1
        with self.assertRaises(ValidationError):
            validators.validate_project_image(file)

    @mock.patch.object(validators, "MAX_IMAGE_DIMENSION", 100)
    def test_rejects_dimensions_above_limit(self):
        """Rejects dimensions above limit."""
        file = make_image_file("gigante.jpg", size=(200, 150))
        with self.assertRaises(ValidationError):
            validators.validate_project_image(file)


class GlbValidatorTests(SimpleTestCase):
    """validate_glb_file (RF-05)."""

    def make_glb(
        self, name: str = "modelo.glb", magic: bytes = b"glTF", extra: bytes = b"\x00" * 1024
    ) -> django.core.files.base.ContentFile[bytes]:
        """Build an uploaded file with the given first bytes."""
        return django.core.files.base.ContentFile(magic + extra, name=name)

    def test_accepts_valid_glb(self):
        """A file starting with the glTF magic bytes is accepted."""
        validators.validate_glb_file(self.make_glb())

    def test_rejects_wrong_magic_bytes(self):
        """Rejects wrong magic bytes."""
        with self.assertRaises(ValidationError):
            validators.validate_glb_file(self.make_glb(magic=b"XXXX"))

    def test_rejects_non_glb_extension(self):
        """Rejects non GLB extension."""
        with self.assertRaises(ValidationError):
            validators.validate_glb_file(self.make_glb(name="modelo.txt"))

    @override_settings(MAX_GLB_UPLOAD_MB=1)
    def test_rejects_file_above_limit(self):
        """Rejects file above limit."""
        file = self.make_glb(extra=b"\x00" * (1024 * 1024 + 100))
        with self.assertRaises(ValidationError):
            validators.validate_glb_file(file)


class WebpVariantTests(SimpleTestCase):
    """webp_variant (RNF-03)."""

    def test_returns_none_for_small_webp(self):
        """A WebP within the width limit is kept as is."""
        file = io.BytesIO(image_bytes("WEBP"))
        self.assertIsNone(validators.webp_variant(file))

    def test_converts_jpeg_to_webp_within_width_limit(self):
        """Converts JPEG to WebP within width limit."""
        file = io.BytesIO(image_bytes("JPEG", size=(2000, 1000)))
        result = validators.webp_variant(file)
        assert result is not None
        content, (width, height) = result
        self.assertLessEqual(width, validators.WEBP_MAX_WIDTH)
        self.assertEqual((width, height), (1600, 800))
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "check.webp"
            path.write_bytes(content)
            with Image.open(path) as img:
                self.assertEqual(img.format, "WEBP")

    def test_returns_none_when_content_is_not_an_image(self):
        """Content that is not an image gives no variant."""
        self.assertIsNone(validators.webp_variant(io.BytesIO(b"not an image")))
