"""Hero image in the home shell: preloads, JSON data and the image script (RF-02, D-17)."""

import importlib.util
import io
import json
import re
import tempfile
from contextlib import redirect_stdout
from pathlib import Path
from types import ModuleType
from unittest import mock

from django.test import SimpleTestCase, override_settings
from PIL import Image

from pages.hero import (
    HERO_DIR,
    MANIFEST_PATH,
    _fallback_file,  # pyright: ignore[reportPrivateUsage]
    hero_images,
)

KIB = 1024
PLAIN_STATIC = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
}
PRELOAD = re.compile(r'<link rel="preload" as="image" type="image/avif"[^>]*>')
SCRIPT_PATH = Path(__file__).resolve().parents[2] / "scripts" / "build_hero_images.py"


def _load_script() -> ModuleType:
    """Import the image script, which lives outside any package.

    Returns:
        The imported module.
    """
    spec = importlib.util.spec_from_file_location("build_hero_images", SCRIPT_PATH)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


@override_settings(STORAGES=PLAIN_STATIC)
class HeroShellTests(SimpleTestCase):
    """Preloads and JSON data of the home shell (RF-02)."""

    def test_home_preloads_one_avif_image_per_crop_with_media(self):
        """The home shell preloads the mobile and desktop crops, each with its media."""
        html = self.client.get("/").content.decode()
        links = PRELOAD.findall(html)
        self.assertEqual(len(links), 2)
        mobile, desktop = links
        self.assertIn('media="(max-width: 640px)"', mobile)
        self.assertIn("hero-mobile-480.avif", mobile)
        self.assertIn('media="(min-width: 641px)"', desktop)
        self.assertIn("hero-desktop-1280.avif", desktop)
        for link in links:
            self.assertIn('fetchpriority="high"', link)
            self.assertIn('imagesizes="100vw"', link)

    def test_other_routes_carry_the_hero_data_without_preload(self):
        """Other shells carry the hero data for a later SPA visit to "Início", but no preload."""
        for route in ("/projetos", "/seja-cliente", "/rota-inexistente"):
            with self.subTest(route=route):
                html = self.client.get(route).content.decode()
                self.assertEqual(PRELOAD.findall(html), [])
                self.assertIn('<script id="hero-images" type="application/json">', html)

    def test_home_embeds_the_hero_data_as_json(self):
        """The shell passes the same URLs to React in a JSON block."""
        html = self.client.get("/").content.decode()
        match = re.search(r'<script id="hero-images" type="application/json">(.*?)</script>', html)
        self.assertIsNotNone(match)
        assert match is not None
        data = json.loads(match.group(1))
        self.assertEqual([crop["name"] for crop in data["crops"]], ["mobile", "desktop"])
        self.assertIn("hero-mobile-720.webp 720w", data["crops"][0]["webp"])
        desktop = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))["crops"]["desktop"]
        self.assertIn(Path(data["src"]).stem.split(".")[0], data["crops"][1]["webp"])
        self.assertTrue(data["src"].endswith(".webp"))
        self.assertEqual((data["width"], data["height"]), (desktop["width"], desktop["height"]))
        for crop in data["crops"]:
            self.assertIn(crop["avif"], html)

    def test_hero_data_is_none_without_generated_variants(self):
        """Without the manifest the shell still renders, with no hero data."""
        with mock.patch("pages.hero.MANIFEST_PATH", Path("/nonexistent/manifest.json")):
            self.assertIsNone(hero_images())

    def test_missing_static_manifest_entry_falls_back_to_the_plain_path(self):
        """A file the static manifest does not know is served from its plain path."""
        with mock.patch("pages.hero.static", side_effect=ValueError("missing")):
            data = hero_images()
        assert data is not None
        self.assertRegex(data["src"], r"/pages/hero/hero-desktop-\d+\.webp$")


class HeroFilesTests(SimpleTestCase):
    """Weight and consistency of the generated variants (RF-02, RNF-03)."""

    def test_every_variant_exists_and_fits_the_weight_limit(self):
        """Each variant is at most 150 KiB; the 720 px mobile crop at most 70 KiB."""
        manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
        files = 0
        for name, crop in manifest["crops"].items():
            for fmt, variants in crop["variants"].items():
                self.assertEqual(
                    [item["width"] for item in variants], sorted(item["width"] for item in variants)
                )
                for item in variants:
                    path = HERO_DIR / item["file"]
                    self.assertTrue(path.exists(), path)
                    size = path.stat().st_size
                    self.assertEqual(size, item["bytes"])
                    self.assertLessEqual(size, 150 * KIB, path.name)
                    if name == "mobile" and item["width"] == 720:
                        self.assertLessEqual(size, 70 * KIB, path.name)
                    self.assertTrue(path.name.endswith(f".{fmt}"))
                    files += 1
        self.assertEqual(files, 10)

    def test_crop_ratios_follow_the_art_direction(self):
        """Desktop crops are 3:2 and mobile crops are 4:5 portrait."""
        manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
        for fmt in ("avif", "webp"):
            for item in manifest["crops"]["desktop"]["variants"][fmt]:
                self.assertAlmostEqual(item["width"] / item["height"], 3 / 2, places=2)
            for item in manifest["crops"]["mobile"]["variants"][fmt]:
                self.assertAlmostEqual(item["width"] / item["height"], 4 / 5, places=2)


class BuildHeroImagesScriptTests(SimpleTestCase):
    """The image script crops, encodes and enforces the weight limits (RF-02)."""

    def setUp(self):
        """Load the script and make a small synthetic photo."""
        self.script = _load_script()
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.source = Path(self.tmp.name) / "source.png"
        Image.new("RGB", (600, 400), (90, 110, 130)).save(self.source)

    def test_build_writes_every_variant_and_the_manifest(self):
        """Building writes both formats of every width plus the manifest."""
        script = self.script
        crops = (
            script.Crop(name="desktop", ratio=3 / 2, focus_x=0.5, widths=(300, 600)),
            script.Crop(name="mobile", ratio=4 / 5, focus_x=0.6, widths=(160, 320)),
        )
        out = Path(self.tmp.name) / "out"
        with mock.patch.object(script, "CROPS", crops), redirect_stdout(io.StringIO()):
            manifest = script.build(self.source, out)
        names = sorted(path.name for path in out.iterdir())
        self.assertEqual(len(names), 9)
        self.assertIn("manifest.json", names)
        self.assertEqual(set(manifest["crops"]), {"desktop", "mobile"})
        with Image.open(out / "hero-mobile-320.webp") as image:
            self.assertEqual(image.size, (320, 400))

    def test_widths_never_enlarge_the_original(self):
        """Widths above the crop give way to the crop's own width."""
        script = self.script
        crop = script.Crop(name="d", ratio=3 / 2, focus_x=0.5, widths=(1280, 1920, 2496))
        self.assertEqual(script.output_widths(crop, 1536), [1280, 1536])
        self.assertEqual(script.output_widths(crop, 3000), [1280, 1920, 2496])
        self.assertEqual(script.output_widths(crop, 1000), [1000])

    def test_fallback_is_the_widest_webp_up_to_1920(self):
        """Browsers without <picture> get the widest desktop WebP that fits 1920 px."""

        def crop(*widths: int) -> dict[str, object]:
            return {"variants": {"webp": [{"file": f"f-{w}.webp", "width": w} for w in widths]}}

        self.assertEqual(_fallback_file(crop(1280, 1536)), "f-1536.webp")
        self.assertEqual(_fallback_file(crop(1280, 1920, 2496)), "f-1920.webp")
        self.assertEqual(_fallback_file(crop(2496, 3000)), "f-2496.webp")

    def test_crop_to_ratio_centers_on_the_focus_and_stays_inside(self):
        """The crop keeps its ratio and never leaves the original."""
        script = self.script
        image = Image.new("RGB", (1000, 500))
        crop = script.Crop(name="m", ratio=4 / 5, focus_x=0.95, widths=(1,))
        result = script.crop_to_ratio(image, crop)
        self.assertEqual(result.size, (400, 500))

    def test_encode_fails_when_the_limit_is_unreachable(self):
        """A limit no quality can meet is an error, not a silent oversize file."""
        script = self.script
        noisy = Image.effect_noise((200, 200), 80).convert("RGB")
        with self.assertRaises(ValueError):
            script.encode(noisy, "webp", 100)
