"""Hero image data for the home shell (RF-02, D-17).

``scripts/build_hero_images.py`` writes the variants and ``manifest.json`` under
``pages/static/pages/hero/``. The shell turns that manifest into one preload per
crop and into a JSON block the React hero reads, both with the same URLs, so
the browser downloads the image once.
"""

import json
from collections.abc import Mapping
from functools import cache
from pathlib import Path
from typing import TypedDict, cast

from django.conf import settings
from django.templatetags.static import static

HERO_DIR = Path(__file__).resolve().parent / "static" / "pages" / "hero"
MANIFEST_PATH = HERO_DIR / "manifest.json"
STATIC_PREFIX = "pages/hero/"

MOBILE_MEDIA = "(max-width: 640px)"
DESKTOP_MEDIA = "(min-width: 641px)"
SIZES = "100vw"
FALLBACK_MAX_WIDTH = 1920


class HeroCrop(TypedDict):
    """One art-directed crop, as the preloads and the ``<picture>`` need it."""

    name: str
    media: str
    sizes: str
    avif: str
    webp: str


class HeroImages(TypedDict):
    """Hero data embedded in the shell as JSON."""

    crops: list[HeroCrop]
    src: str
    width: int
    height: int


def _static_url(file_name: str) -> str:
    """Resolve a hero file to its served URL, hashed when the manifest knows it.

    Args:
        file_name: File name inside the hero static directory.

    Returns:
        The URL, or the plain static path when the manifest has no entry yet.
    """
    path = f"{STATIC_PREFIX}{file_name}"
    try:
        return static(path)
    except ValueError:
        return f"{settings.STATIC_URL}{path}"


def _srcset(variants: list[dict[str, object]]) -> str:
    """Build a ``srcset`` with width descriptors.

    Args:
        variants: The manifest entries of one format.

    Returns:
        The ``srcset`` value, smallest width first.
    """
    return ", ".join(
        f"{_static_url(str(item['file']))} {item['width']}w"
        for item in sorted(variants, key=lambda item: cast(int, item["width"]))
    )


@cache
def _manifest() -> dict[str, dict[str, dict[str, object]]]:
    """Read the manifest written by the image script.

    Returns:
        The ``crops`` mapping of the manifest.
    """
    data = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    return cast(dict[str, dict[str, dict[str, object]]], data["crops"])


def _fallback_file(desktop: Mapping[str, object]) -> str:
    """Pick the desktop WebP used by browsers without ``<picture>`` support.

    Args:
        desktop: The desktop crop of the manifest.

    Returns:
        The file name of the widest WebP up to ``FALLBACK_MAX_WIDTH``, or of
        the narrowest one when all are wider.
    """
    variants = cast(dict[str, list[dict[str, object]]], desktop["variants"])["webp"]
    by_width = sorted(variants, key=lambda item: cast(int, item["width"]))
    fitting = [item for item in by_width if cast(int, item["width"]) <= FALLBACK_MAX_WIDTH]
    return str((fitting[-1] if fitting else by_width[0])["file"])


def hero_images() -> HeroImages | None:
    """Build the hero data the shell embeds (every route; only the home preloads it).

    Returns:
        The crops (mobile first), the fallback image and its size, or None when
        the variants were not generated.
    """
    if not MANIFEST_PATH.exists():
        return None
    crops = _manifest()
    result: list[HeroCrop] = []
    for name, media in (("mobile", MOBILE_MEDIA), ("desktop", DESKTOP_MEDIA)):
        variants = cast(dict[str, list[dict[str, object]]], crops[name]["variants"])
        result.append(
            {
                "name": name,
                "media": media,
                "sizes": SIZES,
                "avif": _srcset(variants["avif"]),
                "webp": _srcset(variants["webp"]),
            }
        )
    desktop = crops["desktop"]
    return {
        "crops": result,
        "src": _static_url(_fallback_file(desktop)),
        "width": cast(int, desktop["width"]),
        "height": cast(int, desktop["height"]),
    }
