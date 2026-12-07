"""Validators for project uploads (RF-05)."""

import io
import tempfile
from pathlib import Path
from unittest import mock

from django.core.exceptions import ValidationError
from django.test import SimpleTestCase, override_settings
from PIL import Image

from projects import validators


def make_image_bytes(fmt: str = "JPEG", size: tuple[int, int] = (200, 150)) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", size, color=(200, 180, 140)).save(buffer, format=fmt)
    return buffer.getvalue()


def make_image_file(name: str, fmt: str = "JPEG", size: tuple[int, int] = (200, 150)):
    from django.core.files.base import ContentFile

    return ContentFile(make_image_bytes(fmt, size), name=name)


class ImageValidatorTests(SimpleTestCase):
    def test_accepts_supported_images(self):
        for name in ("foto.jpg", "foto.jpeg", "foto.png", "foto.webp"):
            with self.subTest(name=name):
                fmt = (
                    "PNG" if name.endswith(".png") else "WEBP" if name.endswith(".webp") else "JPEG"
                )
                validators.validate_project_image(make_image_file(name, fmt=fmt))

    def test_rejects_unsupported_extension(self):
        with self.assertRaises(ValidationError):
            validators.validate_project_image(make_image_file("foto.gif", fmt="GIF"))

    def test_rejects_fake_image_content(self):
        file = mock.Mock()
        file.name = "fake.jpg"
        file.size = 100
        file.read = lambda *a: b"this is not an image at all"
        file.seek = lambda *a: None
        with self.assertRaises(ValidationError):
            validators.validate_project_image(file)

    @override_settings()
    def test_rejects_oversized_file(self):
        file = make_image_file("grande.jpg")
        file.size = validators.MAX_IMAGE_UPLOAD_BYTES + 1
        with self.assertRaises(ValidationError):
            validators.validate_project_image(file)

    @mock.patch.object(validators, "MAX_IMAGE_DIMENSION", 100)
    def test_rejects_dimensions_above_limit(self):
        file = make_image_file("gigante.jpg", size=(200, 150))
        with self.assertRaises(ValidationError):
            validators.validate_project_image(file)


class GlbValidatorTests(SimpleTestCase):
    def make_glb(self, name="modelo.glb", magic=b"glTF", extra=b"\x00" * 1024):
        from django.core.files.base import ContentFile

        return ContentFile(magic + extra, name=name)

    def test_accepts_valid_glb(self):
        validators.validate_glb_file(self.make_glb())

    def test_rejects_wrong_magic_bytes(self):
        with self.assertRaises(ValidationError):
            validators.validate_glb_file(self.make_glb(magic=b"XXXX"))

    def test_rejects_non_glb_extension(self):
        with self.assertRaises(ValidationError):
            validators.validate_glb_file(self.make_glb(name="modelo.txt"))

    @override_settings(MAX_GLB_UPLOAD_MB=1)
    def test_rejects_file_above_limit(self):
        file = self.make_glb(extra=b"\x00" * (1024 * 1024 + 100))
        with self.assertRaises(ValidationError):
            validators.validate_glb_file(file)


class WebpVariantTests(SimpleTestCase):
    def test_returns_none_for_small_webp(self):
        file = io.BytesIO(make_image_bytes("WEBP"))
        self.assertIsNone(validators.webp_variant(file))

    def test_converts_jpeg_to_webp_within_width_limit(self):
        file = io.BytesIO(make_image_bytes("JPEG", size=(2000, 1000)))
        result = validators.webp_variant(file)
        self.assertIsNotNone(result)
        content, (width, height) = result
        self.assertLessEqual(width, validators.WEBP_MAX_WIDTH)
        self.assertEqual((width, height), (1600, 800))
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "check.webp"
            path.write_bytes(content)
            with Image.open(path) as img:
                self.assertEqual(img.format, "WEBP")

    def test_returns_none_when_content_is_not_an_image(self):
        self.assertIsNone(validators.webp_variant(io.BytesIO(b"not an image")))
