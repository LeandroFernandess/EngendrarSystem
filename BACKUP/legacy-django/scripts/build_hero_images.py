"""Generate the responsive hero images (D-17).

The original photo stays out of the repository. This script turns it into the
variants the shell serves: a 3:2 desktop crop and a 4:5 portrait mobile crop,
each in AVIF and WebP at up to three widths, never wider than the original
allows (``output_widths``). For every variant it lowers the quality
step by step until the file fits the weight limit of , and fails when even
the lowest quality does not fit. It also writes ``manifest.json``, the list of
files and sizes the Django shell reads to build the preloads and the
``<picture>`` data.

Usage:
    python scripts/build_hero_images.py assets/source/hero-photo.jpeg
"""

import argparse
import io
import json
import sys
from dataclasses import dataclass
from pathlib import Path

from PIL import Image, ImageOps

sys.dont_write_bytecode = True

OUTPUT_DIR = Path(__file__).resolve().parent.parent / "pages" / "static" / "pages" / "hero"
KIB = 1024
MAX_BYTES = 150 * KIB
MOBILE_720_MAX_BYTES = 70 * KIB
QUALITY_STEP = 4
QUALITY_FLOOR = 30
START_QUALITY = {"avif": 60, "webp": 80}


@dataclass(frozen=True)
class Crop:
    """One art-directed crop of the photo.

    Attributes:
        name: Crop name used in file names and in the manifest.
        ratio: Width divided by height of the crop.
        focus_x: Horizontal center of the crop in the original, from 0 to 1.
        widths: Output widths in pixels, from the smallest.
    """

    name: str
    ratio: float
    focus_x: float
    widths: tuple[int, ...]


"""
Art-directed crops: the desktop keeps the whole 3:2 frame; the mobile is a
4:5 portrait centered on the technical drawing (~60% of the original width).
"""
CROPS = (
    Crop(name="desktop", ratio=3 / 2, focus_x=0.5, widths=(1280, 1920, 2496)),
    Crop(name="mobile", ratio=4 / 5, focus_x=0.6, widths=(480, 720, 960)),
)
FORMATS = ("avif", "webp")


def crop_to_ratio(image: Image.Image, crop: Crop) -> Image.Image:
    """Cut the largest region of the given ratio around the crop focus.

    Args:
        image: The original photo.
        crop: The crop to apply.

    Returns:
        The cropped image.
    """
    width, height = image.size
    target_width = min(width, round(height * crop.ratio))
    target_height = min(height, round(width / crop.ratio))
    left = round(width * crop.focus_x - target_width / 2)
    left = max(0, min(left, width - target_width))
    top = (height - target_height) // 2
    return image.crop((left, top, left + target_width, top + target_height))


def output_widths(crop: Crop, available: int) -> list[int]:
    """Return the widths to generate without enlarging the photo.

    Widths larger than the crop are replaced by the crop's own width, so a
    smaller original still gets its sharpest variant and no upscaled copies.

    Args:
        crop: The crop to generate.
        available: Width in pixels of the crop cut from the original.

    Returns:
        The output widths, from the smallest.
    """
    widths = [width for width in crop.widths if width <= available]
    if len(widths) < len(crop.widths):
        widths.append(available)
    return sorted(set(widths))


def weight_limit(crop: Crop, width: int) -> int:
    """Return the maximum file size of a variant.

    Args:
        crop: The crop of the variant.
        width: The variant width in pixels.

    Returns:
        The limit in bytes.
    """
    if crop.name == "mobile" and width == 720:
        return MOBILE_720_MAX_BYTES
    return MAX_BYTES


def encode(image: Image.Image, fmt: str, limit: int) -> tuple[bytes, int]:
    """Encode an image with the highest quality that fits the limit.

    Args:
        image: The resized image.
        fmt: ``avif`` or ``webp``.
        limit: The maximum size in bytes.

    Returns:
        The encoded bytes and the quality used.

    Raises:
        ValueError: Even the lowest quality is larger than the limit.
    """
    quality = START_QUALITY[fmt]
    while quality >= QUALITY_FLOOR:
        buffer = io.BytesIO()
        if fmt == "avif":
            image.save(buffer, format="AVIF", quality=quality, speed=4)
        else:
            image.save(buffer, format="WEBP", quality=quality, method=6)
        if buffer.tell() <= limit:
            return buffer.getvalue(), quality
        quality -= QUALITY_STEP
    raise ValueError(f"{fmt} stays above {limit // KIB} KiB even at quality {QUALITY_FLOOR}")


def build(source: Path, output: Path) -> dict[str, object]:
    """Generate every variant and the manifest.

    Args:
        source: The original photo.
        output: The directory that receives the files.

    Returns:
        The manifest, also written to ``manifest.json``.
    """
    with Image.open(source) as opened:
        original = ImageOps.exif_transpose(opened).convert("RGB")
    output.mkdir(parents=True, exist_ok=True)
    for stale in output.iterdir():
        if stale.suffix in {".avif", ".webp", ".json"}:
            stale.unlink()

    crops: dict[str, object] = {}
    for crop in CROPS:
        cropped = crop_to_ratio(original, crop)
        variants: dict[str, list[dict[str, object]]] = {fmt: [] for fmt in FORMATS}
        widths = output_widths(crop, cropped.width)
        for width in widths:
            height = round(width / cropped.width * cropped.height)
            resized = cropped.resize(  # pyright: ignore[reportUnknownMemberType]
                (width, height), Image.Resampling.LANCZOS
            )
            for fmt in FORMATS:
                data, quality = encode(resized, fmt, weight_limit(crop, width))
                name = f"hero-{crop.name}-{width}.{fmt}"
                (output / name).write_bytes(data)
                variants[fmt].append(
                    {"file": name, "width": width, "height": height, "bytes": len(data)}
                )
                print(f"{name}: {width}x{height}, q{quality}, {len(data) / KIB:.1f} KiB")
        largest = widths[-1]
        crops[crop.name] = {
            "width": largest,
            "height": round(largest / cropped.width * cropped.height),
            "variants": variants,
        }
    manifest: dict[str, object] = {"crops": crops}
    (output / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    return manifest


def main() -> int:
    """Run the command line.

    Returns:
        The process exit code.
    """
    parser = argparse.ArgumentParser(description="Generate the responsive hero images.")
    parser.add_argument("source", type=Path, help="path of the original photo")
    parser.add_argument("--output", type=Path, default=OUTPUT_DIR, help="output directory")
    args = parser.parse_args()
    try:
        build(args.source, args.output)
    except (OSError, ValueError) as error:
        print(f"error: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
